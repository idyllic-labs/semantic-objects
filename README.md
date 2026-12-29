# Semantic Objects

Semantic Objects is a small language for instructions with objects inside them, such as a chart, a palette or a week. Write “Map [chart 1 5 9 5 2] to music” and you get a tune, because a chart gives heights and music takes them.

![A chart, five color keys and a grid of notes on one flat instrument. A dashed line runs from a point on the chart to the note it plays, and the chart changes shape as it is sorted and reversed.](assets/hero.gif)

[Playground](https://idylliclabs.com/projects/semantic-objects#playground) · [Write-up](https://idylliclabs.com/projects/semantic-objects#write-up) · [Reference](docs/reference.md)

## Try it

You need [Bun](https://bun.sh) 1.3 or later. There is nothing to install after cloning, and no AI model is called.

```sh
git clone https://github.com/idyllic-labs/semantic-objects.git
cd semantic-objects
bun run play "Map [chart 1 5 9 5 2] to music."
```

```text
ϟ 5 heights from the chart to the music

  A4  ·  ·  ■  ·  ·
  G4  ·  ·  ·  ·  ·
  E4  ·  ■  ·  ■  ·
  D4  ·  ·  ·  ·  ■
  C4  ■  ·  ·  ·  ·

  [music1]
```

Run `bun run play` with no sentence to open a prompt. Results stay there under their names, so the next sentence can use `[music1]`. Type `help` for examples, `play` to hear the last tune, or `save tune.wav` to keep it.

![The terminal maps a chart to music, colors that music with a palette, then refuses to map a timer to music because nothing fits.](assets/terminal.svg)

## Objects in a sentence

An object holds data, and a sentence passes that data on. A chart gives its heights to music. A week does too, because some days are fuller than others.

![Two sentences with their objects drawn in place. A chart and a palette make a tune of eight colored notes. A week and the same palette make a tune of five.](assets/sentences.svg)

In the [playground](https://idylliclabs.com/projects/semantic-objects#playground) you can drag, click and type into the objects where they stand.

![The playground plans four jobs into a week with a 15 minute timer between them. The new week appears below the sentence.](assets/playground.png)

## Use it from code

This is [`examples/first.ts`](examples/first.ts). Run it with `bun examples/first.ts`.

```ts
import { language } from "../src/index";

const { run, write } = language();

const result = run("Map [chart 1 5 9 5] to music and color it with [palette #ffaab3 #8fb8ff].");

if (result.ok) {
  for (const m of result.moves) console.log(`${m.amount} from the ${m.from} to the ${m.to}`);
  console.log(write(result.made[0]));
} else console.log(result.why);
```

```text
4 heights from the chart to the music
2 colors from the palette to the music
[music 0 0.5 1 0.5 in #ffaab3 #8fb8ff]
```

`run` returns new objects and leaves yours unchanged. If it cannot follow the sentence, `result.why` says what stopped it.

## What is inside

| Part | What it does |
|---|---|
| [`src/language.ts`](src/language.ts) | Defines kinds and types, and connects two objects |
| [`src/sentence.ts`](src/sentence.ts) | Reads a sentence and carries it out |
| [`src/kinds.ts`](src/kinds.ts) | Declares the eight kinds of object and the four types they exchange |
| [`src/notation.ts`](src/notation.ts) | Turns objects into bracketed text and back |
| [`src/cli.ts`](src/cli.ts) | Runs the terminal, with [`src/wav.ts`](src/wav.ts) for sound |
| [`examples/`](examples) | Five short programs, including a new kind and a new language |
| [`docs/reference.md`](docs/reference.md) | Lists the words, the bracket notation and the results |

## How it works

Each kind of object declares the types it can give and the types it can take. To connect two objects, the program looks for a type that the first gives and the second takes. If there is none, the sentence stops.

![Eight kinds of object on the left are joined to four types in the middle, jobs, heights, a length and colors, by what they give. The types are joined to the same eight kinds on the right by what they take.](assets/declarations.svg)

Follow a line from the left to a type, then a line of the same color to the right, and you have a sentence that runs. When two kinds share more than one type, the sentence can [name the type](docs/reference.md#sentences) it wants. No code mentions a particular pair of kinds. The 27 lines in the picture allow 33 pairings of different kinds, and a [test](test/sentence.test.ts) counts them.

The program skips a word it does not know and reports it. A fixed list of words, such as “not” and “only”, stops the sentence, because skipping one could reverse what you asked for.

## Add a kind of object

A lamp needs three declarations. It then connects to every kind that gives heights or colors, and to every kind that takes heights. Heights run from 0 to 1. This is from [`examples/own-kind.ts`](examples/own-kind.ts).

```ts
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
```

The reference lists [everything a kind can declare](docs/reference.md#declaring-a-kind), such as how to sort it or type it in brackets.

You can replace the types too. [`examples/own-language.ts`](examples/own-language.ts) has a recipe, a pantry and a shopping list, and works out what to buy.

## Limits

- A model could write these sentences and read the messages, but that is untested.
- There are no conditions or loops, and many reasonable ways to ask for something will not be understood.
- The list of words that stop a sentence is incomplete, so “all except” stops it and “leaving out” does not. Show people the words in `result.skipped`.
- A connection can be possible and still mean nothing. The program will turn a chart of rainfall into a tune.

## Tests

```sh
bun install
bun run check
bun test
```

`check` runs the type checker. The tests also run every example in the reference.

## What we learned

In our prototype, every object had working controls and the sentences did nothing. A description of an object's fields does not say what another object could use, so a person or a model would have to work that out for every sentence. Here each object declares once what it gives and what it takes. The [write-up](https://idylliclabs.com/projects/semantic-objects#write-up) makes the full argument and includes a dated journal.

## Related work

- [Embark](https://www.inkandswitch.com/embark/), by Paul Sonnentag, Alexander Obenauer and Geoffrey Litt at Ink & Switch, puts places, dates, formulas and live views inside a text outline. It came first. Its map view accepts any object with a location.
- [MCP Apps](https://blog.modelcontextprotocol.io/posts/2026-01-26-mcp-apps/) is a standard that lets a tool show a working interface inside a conversation with a model.

## License

[MIT](LICENSE). Made by William Chen at Idyllic Labs.
