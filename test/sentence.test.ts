import { describe as group, expect, test } from "bun:test";
import { spawnSync } from "node:child_process";
import { kinds, language, standard, types, wav, type Data, type Definition, type Kind, type Obj, type Part } from "../src/index";
import { blend, place } from "../src/kinds";

const lang = language(), { connect, fits } = lang;
const obj = <K extends keyof Data>(kind: K, data?: Partial<Data[K]>, id: string = kind): Obj => lang.make(kind, id, data);
const good = (...parts: Part[]) => { const r = lang.run(parts); if (!r.ok) throw new Error(r.why); return r; };
const bad = (...parts: Part[]) => { const r = lang.run(parts); if (r.ok) throw new Error("ran, but should have stopped"); return r; };
const data = (o: Obj | undefined) => o!.data;

group("connecting objects", () => {
  test("uses a type both sides declare", () => {
    const r = connect(obj("tasks"), obj("week"));
    expect(r.ok && r.type).toBe("jobs");
  });
  test("refuses when no type fits, and names both sides", () => {
    const r = connect(obj("timer"), obj("music"));
    expect(!r.ok && r.why).toBe("The timer gives a length. The music takes heights or colors. Nothing fits.");
  });
  test("leaves both objects as they were", () => {
    const a = obj("chart"), b = obj("music"), before = JSON.stringify([a, b]);
    connect(a, b);
    expect(JSON.stringify([a, b])).toBe(before);
  });
  test("refuses an empty object", () => {
    const r = connect(obj("tasks", { jobs: [{ name: "x", minutes: 30, done: true }] }), obj("music"));
    expect(!r.ok && r.why).toContain("empty");
  });
  test("music rounds heights to its five pitches", () => {
    const r = connect(obj("chart", { heights: [0.1, 0.4, 0.9, 7] }), obj("music"));
    expect(r.ok && data(r.object).heights).toEqual([0, 0.5, 1, 1]);
  });
  test("a gradient gives one color for each step", () => {
    const r = connect(obj("gradient", { colors: ["#000000", "#ffffff"] }), obj("music"));
    expect(r.ok && data(r.object).colors.length).toBe(8);
    expect(blend(["#000000", "#ffffff"], 0.5)).toBe("#808080");
    expect(blend(["#123456"], 0.7)).toBe("#123456");
  });
  test("every kind can go somewhere", () => {
    for (const k of Object.keys(kinds)) expect(fits(k).length).toBeGreaterThan(0);
  });
});

group("planning", () => {
  test("counts the gap between jobs", () => {
    const jobs = [{ name: "a", minutes: 120 }, { name: "b", minutes: 120 }];
    expect(place([[], []], jobs, 0).days.map((d) => d.length)).toEqual([2, 0]);
    expect(place([[], []], jobs, 15).days.map((d) => d.length)).toEqual([1, 1]);
  });
  test("returns a job that fits nowhere", () => {
    expect(place([[]], [{ name: "a", minutes: 241 }], 0).left.length).toBe(1);
    expect(good("Plan ", obj("tasks", { jobs: [{ name: "Dig a pond", minutes: 300 }] }), " into ", obj("week")).notes).toEqual(["There was no room for Dig a pond."]);
  });
  test("the timer arrives before the jobs do", () => {
    const r = good("Plan ", obj("tasks"), " into ", obj("week"), " with ", obj("timer"), " between each one.");
    expect(data(r.made[0]).gap).toBe(15);
    expect(r.moves.map((m) => m.amount)).toEqual(["15 minutes", "4 jobs"]);
    expect(r.skipped).toEqual([]);
  });
});

group("sentences", () => {
  test("the original sentence runs", () => {
    const r = good("Apply the colors in ", obj("palette"), ", and map this ", obj("chart"), " to music ", obj("music"), ".");
    expect(r.made.length).toBe(1);
    expect(data(r.made[0]).heights).toEqual(data(obj("chart")).heights);
    expect(data(r.made[0]).colors).toEqual(data(obj("palette")).colors);
    expect(r.made[0].from).toEqual(["palette", "chart"]);
  });
  test("a target can be a word", () => expect(good("Map ", obj("chart"), " to music").made[0].kind).toBe("music"));
  test("“it” is the last result", () => {
    const r = good("Sort ", obj("chart"), ", turn it into motion and color it with ", obj("gradient"), ".");
    const motion = r.made.at(-1)!;
    expect(motion.kind).toBe("motion");
    expect(data(motion).heights[0]).toBe(0);
    expect(data(motion).colors.length).toBe(8);
  });
  test("“the music” is the one made, and “music” is another", () => {
    const r = good("Map ", obj("chart"), " to music, color the music with ", obj("palette"), " and turn ", obj("week"), " into music");
    expect(r.made.map((o) => o.kind)).toEqual(["music", "music"]);
    expect(data(r.made[1]).heights.length).toBe(5);
  });
  test("two extras after one “with”", () => {
    const r = good("Plan ", obj("tasks"), " into ", obj("week"), " with ", obj("timer"), " and ", obj("palette"), ".");
    expect([data(r.made[0]).gap, data(r.made[0]).colors.length]).toEqual([15, 5]);
  });
  test("naming a type overrides the first match", () => {
    const m = obj("music", { colors: ["#111111"] });
    expect(data(good("Map ", m, " to ", obj("chart")).made[0]).colors).toEqual([]);
    expect(data(good("Map the colors in ", m, " to ", obj("chart")).made[0]).colors).toEqual(["#111111"]);
  });
  test("make works backwards", () => expect(good("Make a tune from ", obj("week"), " with ", obj("palette")).made[0].kind).toBe("music"));
  test("a result goes into the next sentence", () => {
    const week = good("Plan ", obj("tasks"), " into ", obj("week")).made[0];
    const music = good("Turn ", { ...week, id: "again" }, " into music.").made[0];
    expect(data(music).heights.length).toBe(5);
  });
  test("the given objects are never altered", () => {
    const parts: Part[] = ["Reverse ", obj("chart"), " and sort ", obj("tasks")], before = JSON.stringify(parts);
    good(...parts);
    expect(JSON.stringify(parts)).toBe(before);
  });
  test("two objects of one kind stay separate", () => {
    const r = good("Map ", obj("chart", { heights: [1] }, "a"), " to ", obj("chart", {}, "b"));
    expect(r.made.map((o) => o.id)).toEqual(["b"]);
  });
});

group("stopping", () => {
  test("words that reverse the meaning", () => {
    for (const w of ["Do not map ", "Don’t map ", "Never map ", "I won't map ", "Cannot map ", "Only map "]) expect(bad(w, obj("chart"), " to music").why).toContain("I cannot follow");
    expect(bad("Map ", obj("chart"), " to music without ", obj("palette")).why).toContain("without");
    expect(bad("Map ", obj("chart"), " to music only when I ask").why).toContain("only");
    expect(bad("Map ", obj("chart"), " to music and skip the loud part").why).toContain("skip");
    expect(bad("Map ", obj("chart"), " to music, nor loudly").why).toContain("nor");
  });
  test("other unknown words are reported with their place", () => {
    const r = good("Map ", obj("chart"), " to cheerful music");
    expect(r.skipped).toEqual([{ part: 2, start: 4, end: 12, word: "cheerful" } as any]);
  });
  test("an unknown instruction", () => expect(bad("Launch ", obj("chart")).why).toContain("I do not know how to “launch”"));
  test("a missing target offers the kinds that fit", () => {
    const r = bad("Map ", obj("timer"), " into ");
    expect(r.offers!.map((o) => o.kind)).toEqual(["week"]);
    expect(bad("Map ", obj("timer")).offers![0].text).toBe("into a week");
  });
  test("a label that disagrees with its object", () => expect(bad("Map ", obj("chart"), " to music ", obj("week")).why).toContain("the object beside it is a week"));
  test("an object with no part in the instruction", () => expect(bad("Map ", obj("chart"), " to music ", obj("music"), " ", obj("timer")).why).toContain("what the timer is doing"));
  test("“it” with nothing made", () => expect(bad("Turn it into music").why).toContain("Nothing has been made"));
  test("colors with nowhere to go", () => expect(bad("Apply the colors in ", obj("palette"), ".").why).toContain("Say where the palette should go"));
  test("sorting colors", () => expect(bad("Sort ", obj("palette")).why).toContain("does not say how"));
  test("an object into itself", () => expect(bad("Reverse ", obj("chart"), " and map it to it").why).toContain("into itself"));
  test("nothing written", () => { expect(bad("").why).toContain("Write an instruction"); expect(bad("Hello there").why).toContain("no instruction"); });
  test("odd input never throws", () => {
    const bits: Part[] = ["map", "with", "to", "it", "and", ",", "the colors in", "make", "from", "sort", "color", "apply", "music", "week", "plan", "🎵", "constructor", obj("chart"), obj("timer"), obj("tasks"), obj("palette")];
    let seed = 7; const pick = () => bits[(seed = (seed * 48271) % 2147483647) % bits.length];
    for (let n = 0; n < 20000; n++) lang.run(Array.from({ length: 1 + (n % 9) }, pick).flatMap((p) => [p, " "]));
  });
});

group("sentences as text", () => {
  test("an object keeps its data when written and read back", () => {
    const made = good("Plan ", obj("tasks"), " into ", obj("week"), " with ", obj("timer"), " and ", obj("palette")).made[0];
    const samples = [...Object.keys(kinds).map((k) => lang.make(k, k)), made, obj("music", { tempo: 90, colors: ["#111111", "#222222"] }), obj("tasks", { jobs: [{ name: "Rake 2 beds", minutes: 30, done: true }] })];
    for (const o of samples) expect((lang.read(lang.write(o))[1] as Obj).data).toEqual(o.data);
  });
  test("an untyped object is a blank one", () => expect((lang.read("[task list]")[1] as Obj).data).toEqual(kinds.tasks.blank));
  test("numbers above one are scaled by the largest", () => {
    expect((lang.read("[chart 1 5 10]")[1] as Obj).data.heights).toEqual([0.1, 0.5, 1]);
    expect((lang.read("[chart 0 0]")[1] as Obj).data.heights).toEqual([0, 0]);
  });
  test("a named object can be used twice", () => {
    const c = obj("chart", { heights: [0, 1] });
    const r = lang.run("Map [mine] to music and turn [mine] into motion", { mine: c });
    expect(r.ok && r.made.length).toBe(2);
  });
  test("a result keeps apart from the objects in the next sentence", () => {
    const week = (lang.run("Plan [tasks] into [week]") as any).made[0];
    const r = lang.run("Turn [week] into music and color it with [palette].", { week });
    expect(r.ok && [r.made[0].data.heights.length, r.made[0].data.colors.length]).toEqual([5, 5]);
    const again = good("Map ", good("Map ", obj("chart"), " to music").made[0], " to music");
    expect(again.made.length).toBe(1);
    expect(again.moves[0].fromId).not.toBe(again.moves[0].toId);
  });
  for (const [text, why] of [
    ["Map [chart 1 x] to music", "should be numbers"], ["Map [chart -1] to music", "should be numbers"], ["Color [chart] with [palette red]", "is not a color"],
    ["Map [timer 0] to [week]", "number of minutes"], ["Plan [tasks Paint] into [week]", "a job and its minutes"], ["Sort [week Someday Rest 10]", "start with a day"],
    ["Map [rocket] to music", "I do not know “rocket”"], ["Map [chart to music", "missing its partner"], ["Map chart] to music", "missing its partner"], ["Map [] to music", "I do not know “”"], ["Map [constructor] to music", "I do not know"],
  ]) test(`${text}`, () => { const r = lang.run(text); expect(!r.ok && r.why).toContain(why); });
  test("a mistake says where it is", () => { const r = lang.run("Map [nope] to music"); expect(!r.ok && r.at).toEqual({ part: 0, start: 4, end: 10 }); });
});

group("declarations", () => {
  test("taking a declaration away stops the sentence", () => {
    const { heights, ...rest } = kinds.music.takes;
    const deaf = language({ types, kinds: { ...kinds, music: { ...kinds.music, takes: rest } } });
    const r = deaf.run("Map [chart] to music");
    expect(!r.ok && r.why).toBe("The chart gives heights. The music takes colors. Nothing fits.");
  });
  test("a new kind works with the old ones", () => {
    const lamp = { name: "lamp", blank: { levels: [] as number[] }, gives: {}, takes: { heights: (_: unknown, levels: number[]) => ({ levels }) } };
    const r = language({ types, kinds: { ...kinds, lamp } }).run("Turn [week] into a lamp");
    expect(r.ok && r.made[0].data.levels.length).toBe(5);
  });
  test("a kind with no text form is read as JSON", () => {
    const l = language({ types, kinds: { lamp: { name: "lamp", blank: { levels: [1] }, gives: {}, takes: {} } } });
    expect((l.read('[lamp {"levels":{"a":2}}]')[1] as Obj).data).toEqual({ levels: { a: 2 } });
    const r = l.run("Map [lamp 1 2] to it");
    expect(!r.ok && r.why).toBe("In the lamp, “1 2” should be JSON, because this kind declares no text form of its own.");
  });
  test("a new type brings its own verb", () => {
    const def = { types: { ...types, scent: { words: ["scent"], onto: ["perfume"], say: () => "a scent" } }, kinds: { rose: { name: "rose", blank: { s: "sweet" }, gives: { scent: (d: any) => d.s }, takes: {} }, room: { name: "room", blank: { s: "" }, gives: {}, takes: { scent: (_: any, s: string) => ({ s }) } } } };
    const r = language(def).run("Perfume [room] with [rose]");
    expect(r.ok && r.made[0].data).toEqual({ s: "sweet" });
  });
  test("a kind nobody takes from says so", () => {
    const r = language({ types, kinds: { timer: kinds.timer } }).run("Map [timer]");
    expect(!r.ok && r.why).toContain("Nothing here takes");
  });
  test("an object of an unknown kind is a mistake in the program", () => expect(() => lang.run([{ id: "x", kind: "rocket", data: {} }])).toThrow("There is no kind"));
  test("27 declarations make 33 pairings, and a lamp with 3 more adds 10", () => {
    const size = (def: Definition) => {
      const all = Object.keys(def.kinds), l = language(def);
      return [all.reduce((n, k) => n + Object.keys(def.kinds[k].gives).length + Object.keys(def.kinds[k].takes).length, 0), all.flatMap((k) => l.fits(k)).length];
    };
    const lamp: Kind = { name: "lamp", blank: { levels: [1], shades: [] }, gives: { heights: (d) => d.levels }, takes: { heights: (d, levels) => ({ ...d, levels }), colors: (d, shades) => ({ ...d, shades }) } };
    expect(size(standard)).toEqual([27, 33]);
    expect(size({ types, kinds: { ...kinds, lamp } })).toEqual([30, 43]);
  });
});

test("a tune is a sound file of the right length", () => {
  const w = wav({ heights: [0, 1], tempo: 120 });
  expect(new TextDecoder().decode(w.slice(0, 4))).toBe("RIFF");
  expect(w.length).toBe(44 + Math.ceil((2 * 0.25 + 0.4) * 22050) * 2);
});

group("the terminal", () => {
  const cli = (args: string[], input?: string) => spawnSync("bun", ["src/cli.ts", ...args], { input, encoding: "utf8", env: { ...process.env, NO_COLOR: "1", FORCE_COLOR: "" }, cwd: new URL("..", import.meta.url).pathname });
  test("runs one sentence", () => { const r = cli(["Map [chart 0 9] to music"]); expect(r.status).toBe(0); expect(r.stdout).toContain("A4  ·  ■"); });
  test("fails when the sentence stops", () => { const r = cli(["Map [timer 15] to music"]); expect(r.status).toBe(1); expect(r.stdout).toContain("Nothing fits."); });
  test("keeps results by name", () => expect(cli([], "Turn [week] into music\nReverse [music1]\nquit\n").stdout).toContain("[music2]"));
});
