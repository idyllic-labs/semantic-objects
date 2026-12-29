/* The eight kinds that come with the project, and the four types they share. */
import { count, list, type Kind, type Paint, type Type } from "./language";

export type Job = { name: string; minutes: number; done?: boolean };
/** Everything that can pass between two objects. Heights run from 0 to 1. */
export type Carry = { colors: string[]; heights: number[]; jobs: Job[]; length: number };

export const types: { [T in keyof Carry]: Type<Carry[T]> } = {
  jobs: { words: ["jobs"], into: ["plan", "schedule"], say: (v) => count(v.length, "job") },
  heights: { words: ["heights", "values"], say: (v) => count(v.length, "height") },
  length: { words: ["length", "total"], called: "a length", say: (v) => count(v, "minute") },
  colors: { words: ["colors", "colours"], onto: ["color", "colour", "paint"], say: (v) => count(v.length, "color") },
};

/** What each kind of object holds. */
export type Data = {
  palette: { colors: string[] };
  gradient: { colors: string[] };
  chart: { heights: number[]; colors: string[] };
  music: { heights: number[]; colors: string[]; tempo: number };
  motion: { heights: number[]; colors: string[] };
  timer: { minutes: number };
  tasks: { jobs: Job[] };
  week: { days: Job[][]; gap: number; colors: string[]; left: Job[] };
};

/** Minutes available in one day of a week. */
export const ROOM = 240;
export const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri"];
export const PITCHES = ["C4", "D4", "E4", "G4", "A4"];

export const kinds: { [K in keyof Data]: Kind<Data[K], Carry> } = {
  palette: {
    name: "palette",
    blank: { colors: ["#ff6f61", "#f7bd57", "#a8e2f0", "#72aeff", "#ae93ff"] },
    gives: { colors: (d) => d.colors },
    takes: { colors: (_, colors) => ({ colors }) },
    reverse: (d) => ({ colors: [...d.colors].reverse() }),
    text: { read: (t) => ({ colors: hexes(t) }), write: (d) => d.colors.join(" ") },
    draw: (d, paint) => [d.colors.map((c) => paint("███", c)).join(" "), d.colors.join(" ")],
  },
  gradient: {
    name: "gradient",
    words: ["blend"],
    blank: { colors: ["#72aeff", "#ff6f61"] },
    // Eight samples along the blend, so one gradient can color eight steps.
    gives: { colors: (d) => Array.from({ length: 8 }, (_, i) => blend(d.colors, i / 7)) },
    takes: { colors: (_, colors) => ({ colors }) },
    reverse: (d) => ({ colors: [...d.colors].reverse() }),
    text: { read: (t) => ({ colors: hexes(t) }), write: (d) => d.colors.join(" ") },
    draw: (d, paint) => [Array.from({ length: 32 }, (_, i) => paint("█", blend(d.colors, i / 31))).join(""), d.colors.join(" ")],
  },
  chart: {
    name: "chart",
    words: ["graph"],
    blank: { heights: [0.25, 0.5, 1, 0.5, 0, 0.5, 0.75, 0.25], colors: [] },
    gives: { heights: (d) => d.heights },
    takes: {
      heights: (d, heights) => ({ ...d, heights: heights.map(clamp) }),
      colors: (d, colors) => ({ ...d, colors }),
    },
    sort: (d) => ({ ...d, heights: [...d.heights].sort((a, b) => a - b) }),
    reverse: (d) => ({ ...d, heights: [...d.heights].reverse() }),
    text: { read: (t) => series(t), write: points },
    draw: (d, paint) => plot(d, paint, "●"),
  },
  music: {
    name: "music",
    words: ["tune", "song", "melody"],
    bare: true,
    blank: { heights: [0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5], colors: ["#b9bdc4"], tempo: 120 },
    gives: { heights: (d) => d.heights, colors: (d) => d.colors },
    takes: {
      heights: (d, heights) => ({ ...d, heights: heights.map(toPitch) }),
      colors: (d, colors) => ({ ...d, colors }),
    },
    sort: (d) => ({ ...d, heights: [...d.heights].sort((a, b) => a - b) }),
    reverse: (d) => ({ ...d, heights: [...d.heights].reverse() }),
    text: {
      read: (t) => { const [, rest, tempo] = t.match(/^(.*?)(?:\bat\s+(\d+))?$/)!, d = series(rest); return { heights: d.heights.map(toPitch), colors: d.colors.length ? d.colors : ["#b9bdc4"], tempo: Math.max(20, Math.min(400, +(tempo ?? 120))) }; },
      write: (d) => points(d) + (d.tempo === 120 ? "" : ` at ${d.tempo}`),
    },
    draw: (d, paint) => plot(d, paint, "■", PITCHES),
  },
  motion: {
    name: "motion",
    words: ["animation"],
    bare: true,
    blank: { heights: [0, 0.6, 1, 0.6, 0, 0.6, 1, 0.6], colors: ["#72aeff"] },
    gives: { heights: (d) => d.heights, colors: (d) => d.colors },
    takes: {
      heights: (d, heights) => ({ ...d, heights: heights.map(clamp) }),
      colors: (d, colors) => ({ ...d, colors }),
    },
    sort: (d) => ({ ...d, heights: [...d.heights].sort((a, b) => a - b) }),
    reverse: (d) => ({ ...d, heights: [...d.heights].reverse() }),
    text: { read: (t) => { const d = series(t); return { ...d, colors: d.colors.length ? d.colors : ["#72aeff"] }; }, write: points },
    draw: (d, paint) => plot(d, paint, "◆"),
  },
  timer: {
    name: "timer",
    words: ["break", "breaks"],
    blank: { minutes: 15 },
    gives: { length: (d) => d.minutes },
    takes: { length: (_, minutes) => ({ minutes }) },
    text: { read: (t) => ({ minutes: minutes(t) }), write: (d) => `${d.minutes}` },
    draw: (d) => [`${Math.floor(d.minutes / 60)}:${String(d.minutes % 60).padStart(2, "0")}:00`],
  },
  tasks: {
    name: "task list",
    words: ["task", "tasks", "list"],
    blank: { jobs: [{ name: "Repot the fern", minutes: 60 }, { name: "Paint the shelf", minutes: 120 }, { name: "Write the invitation", minutes: 45 }, { name: "Cook for Friday", minutes: 90 }] },
    // Finished jobs stay on the list and are never passed on.
    gives: {
      jobs: (d) => open(d.jobs),
      heights: (d) => share(open(d.jobs).map((j) => j.minutes)),
      length: (d) => total(open(d.jobs)),
    },
    takes: { jobs: (_, jobs) => ({ jobs }) },
    sort: (d) => ({ jobs: [...d.jobs].sort((a, b) => a.minutes - b.minutes) }),
    reverse: (d) => ({ jobs: [...d.jobs].reverse() }),
    text: { read: (t) => ({ jobs: t.split(",").map(job) }), write: (d) => d.jobs.map(write).join(", ") },
    draw: (d) => d.jobs.map((j) => `${j.done ? "✓" : "○"} ${j.name.padEnd(Math.max(...d.jobs.map((x) => x.name.length)))}  ${j.minutes} min`),
  },
  week: {
    name: "week",
    words: ["calendar"],
    blank: { days: [[{ name: "Pottery", minutes: 90 }], [], [], [{ name: "Market", minutes: 180 }], []], gap: 0, colors: [], left: [] },
    gives: {
      jobs: (d) => d.days.flat(),
      heights: (d) => d.days.map((day) => total(day) / ROOM),
      length: (d) => total(d.days.flat()),
    },
    takes: {
      jobs: (d, jobs) => ({ ...d, ...place(d.days, jobs, d.gap) }),
      colors: (d, colors) => ({ ...d, colors }),
      // A length given to a week is the rest it leaves between two jobs.
      length: (d, gap) => ({ ...d, gap }),
    },
    notes: (d) => (d.left.length ? [`There was no room for ${list(d.left.map((j) => j.name))}.`] : []),
    text: {
      read(t) {
        const week: Data["week"] = { days: DAYS.map(() => []), gap: 0, colors: [], left: [] };
        for (const part of t.split(",").map((p) => p.trim())) {
          const [first, ...rest] = part.split(/\s+/), day = DAYS.findIndex((d) => first.toLowerCase().startsWith(d.toLowerCase()));
          if (day >= 0) week.days[day].push(job(rest.join(" ")));
          else if (first === "gap") week.gap = minutes(rest.join(" "));
          else if (first === "in") week.colors = hexes(rest.join(" "));
          else throw new Error(`“${part}” should start with a day, such as Mon Pottery 90.`);
        }
        return week;
      },
      write: (d) => [...d.days.flatMap((day, i) => day.map((j) => `${DAYS[i]} ${write(j)}`)), ...(d.gap ? [`gap ${d.gap}`] : []), ...(d.colors.length ? [`in ${d.colors.join(" ")}`] : [])].join(", "),
    },
    // One cell of the bar is ten minutes.
    draw(d, paint) {
      let n = 0;
      return d.days.map((day, i) => {
        const bar = day.map((j) => { const c = d.colors[n++ % (d.colors.length || 1)], cells = "█".repeat(Math.max(1, Math.round(j.minutes / 10))); return c ? paint(cells, c) : cells; }).join("╌".repeat(Math.round(d.gap / 10)));
        const free = "·".repeat(Math.max(0, Math.round((ROOM - used(day, d.gap)) / 10)));
        return `${DAYS[i]}  ${bar}${free}  ${day.map(write).join(", ")}`.trimEnd();
      });
    },
  },
};

const clamp = (n: number) => Math.max(0, Math.min(1, n));
/** The nearest of the five pitches, still written as a height. */
export const toPitch = (height: number) => Math.round(clamp(height) * 4) / 4;
const open = (jobs: Job[]) => jobs.filter((j) => !j.done);
const total = (jobs: Job[]) => jobs.reduce((n, j) => n + j.minutes, 0);
const share = (values: number[]) => values.map((v) => v / Math.max(...values));

/** Minutes a day has used, counting the gaps between its jobs. */
export const used = (day: Job[], gap: number) => total(day) + gap * Math.max(0, day.length - 1);

/** Puts each job on the first day with room. What fits nowhere is returned. */
export function place(days: Job[][], jobs: Job[], gap: number) {
  const next = days.map((day) => [...day]), left: Job[] = [];
  for (const j of jobs) {
    const day = next.find((d) => used([...d, j], gap) <= ROOM);
    if (day) day.push(j); else left.push(j);
  }
  return { days: next, left };
}

/** The color a fraction of the way along evenly spaced stops. */
export function blend(stops: string[], at: number) {
  const x = clamp(at) * (stops.length - 1), i = Math.min(Math.floor(x), Math.max(0, stops.length - 2));
  const a = rgb(stops[i]), b = rgb(stops[i + 1] ?? stops[i]);
  return "#" + a.map((v, k) => Math.round(v + (b[k] - v) * (x - i)).toString(16).padStart(2, "0")).join("");
}
export const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

/* Reading and writing objects as text. */
function hexes(text: string) {
  return text.trim().split(/\s+/).map((c) => { if (!/^#[0-9a-f]{6}$/i.test(c)) throw new Error(`“${c}” is not a color. Write colors like #ff6f61.`); return c.toLowerCase(); });
}
/** Numbers from 0 to 1. If any is larger, all are divided by the largest. */
function series(text: string) {
  const [numbers, colors] = text.split(/\bin\b/), raw = numbers.trim().split(/[\s,]+/).map(Number);
  if (raw.some((n) => !Number.isFinite(n) || n < 0) || !numbers.trim()) throw new Error(`“${numbers.trim()}” should be numbers from zero up, such as 1 5 9 5.`);
  const top = Math.max(...raw);
  return { heights: raw.map((n) => (top > 1 ? n / top : n)), colors: colors ? hexes(colors) : [] };
}
function points(d: { heights: number[]; colors: string[] }) {
  return d.heights.map((h) => +h.toFixed(3)).join(" ") + (d.colors.length ? ` in ${d.colors.join(" ")}` : "");
}
function minutes(text: string) {
  const m = text.trim().match(/^(\d+)(\s*(min|minutes))?$/);
  if (!m || +m[1] === 0) throw new Error(`“${text.trim()}” should be a number of minutes, such as 15.`);
  return +m[1];
}
function job(text: string): Job {
  const m = text.trim().match(/^(.+?)\s+(\d+)(?:\s*min)?(\s+done)?$/);
  if (!m || +m[2] === 0) throw new Error(`“${text.trim()}” should be a job and its minutes, such as Paint the shelf 120.`);
  return { name: m[1], minutes: +m[2], ...(m[3] ? { done: true } : {}) };
}
const write = (j: Job) => `${j.name.replace(/[[\],]/g, " ")} ${j.minutes}${j.done ? " done" : ""}`;

/** Five rows, highest at the top. */
function plot(d: { heights: number[]; colors: string[] }, paint: Paint, mark: string, names?: string[]) {
  return [4, 3, 2, 1, 0].map((row) => `${names ? names[row] + "  " : ""}${d.heights.map((h, i) => { const c = d.colors[i % (d.colors.length || 1)]; return Math.round(h * 4) !== row ? "·" : c ? paint(mark, c) : mark; }).join("  ")}`);
}
