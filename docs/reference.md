# Reference

- [Sentences](#sentences)
- [Objects as text](#objects-as-text)
- [Results](#results)
- [Declaring a kind](#declaring-a-kind)
- [Terminal commands](#terminal-commands)
- [Functions](#functions)

## Sentences

A sentence is one or more instructions, separated by commas, full stops, “and” or “then”.

| Instruction | Example |
|---|---|
| Pass something on | `Map [chart] to music.` |
| Start from the target | `Make a tune from [week].` |
| Color | `Color [chart] with [palette].` |
| Plan jobs | `Plan [tasks] into [week].` |
| Sort or reverse | `Sort [chart].` |

`turn`, `apply`, `use`, `put` and `send` mean the same as `map`. `paint` means `color`, `schedule` means `plan` and `flip` means `reverse`.

**The target.** It can be an object in brackets, or the name of a kind, which makes a new one. `music` is a new piece of music. `the music` is the one already made, if there is one.

**More objects.** `with` adds objects to the same target: `Plan [tasks] into [week] with [timer 15] and [palette].` They are passed on before the main object, so the week knows its gaps before the jobs arrive.

**The last result.** `it` stands for it: `Sort [chart] and turn it into motion.`

**Choosing the type.** When several types fit, the first of jobs, heights, length and colors is used. Name one to choose: `Map the colors in [music] to [chart].`

**Words it does not know.** They are skipped and reported. `not`, `no`, `nor`, `neither`, `never`, `none`, `cannot`, `without`, `except`, `unless`, `if`, `until`, `when`, `or`, `instead`, `only`, `just`, `skip`, `ignore`, `but`, `half`, `twice`, `backwards` and any word ending in “n't” stop the sentence.

## Objects as text

An object is its kind and its contents in square brackets. Leave out the contents for a ready-made one, such as `[week]`.

| Kind | Example | Contents |
|---|---|---|
| palette | `[palette #ffaab3 #8fb8ff]` | Colors, as six digits after `#` |
| gradient | `[gradient #8fb8ff #ffaab3]` | The colors it blends. It gives eight samples |
| chart | `[chart 1 5 9 5]` | Numbers from zero up. If any is above 1, all are divided by the largest. Colors are optional, as in music |
| music | `[music 0 0.5 1 in #ffaab3 at 90]` | Numbers as in a chart, rounded to five pitches. Colors and tempo are optional |
| motion | `[motion 0 1 0 in #8fb8ff]` | Numbers as in a chart. Colors are optional |
| timer | `[timer 15]` | Minutes |
| task list | `[task list Read 45, Bake 90 done]` | Jobs with their minutes. Finished jobs are not passed on |
| week | `[week Mon Pottery 90, Thu Market 180, gap 15]` | Jobs with their day, and the minutes to leave between them. Colors are optional, as in `[week Mon Pottery 90, in #ffaab3]` |

A day in a week holds 240 minutes. A job goes on the first day with room, and a job that fits nowhere is named in `result.notes`.

`bun run play objects` prints what every kind gives and takes.

## Results

`run` returns one of two shapes.

| When `ok` is `true` | |
|---|---|
| `made` | The new or changed objects, the latest last |
| `moves` | What passed between objects, each with `type`, `amount`, `from`, `to`, `fromId` and `toId` |
| `notes` | Anything a person should know, such as a job that did not fit |
| `skipped` | The place of every word that was skipped, as `part`, `start` and `end` |

| When `ok` is `false` | |
|---|---|
| `why` | What stopped the sentence |
| `at` | The place of the word it stopped at, if there is one |
| `offers` | Ways to finish a sentence that has no target yet |
| `skipped` | As above |

Nothing is made when a sentence stops, even if an earlier instruction in it was fine.

## Declaring a kind

`language({ types, kinds })` takes an object of kinds. The key is the name you use in code, such as `tasks`, and `name` is the one used in sentences, such as “task list”.

| Field | Meaning |
|---|---|
| `name` | The name in sentences and messages |
| `words` | Other words for it. Optional |
| `bare` | `true` for a name that takes no “a”, such as music. Optional |
| `blank` | The data of a new object |
| `gives` | For each type it can give, a function from its data to the value |
| `takes` | For each type it can take, a function from its data and the value to new data |
| `sort`, `reverse` | Functions from data to data. Without them, those two verbs refuse the object |
| `notes` | A function from data to a list of things a person should know. Optional |
| `text` | `read`, from the text after the name to data, and `write`, back again. Without it, the contents are JSON |
| `draw` | A function from data to lines of text for the terminal. Optional |

The values of the four standard types are:

| Type | Value |
|---|---|
| `heights` | A list of numbers from 0 to 1. Scale your own data to that range, because larger numbers are cut to 1 |
| `colors` | A list of colors such as `"#ffaab3"` |
| `jobs` | A list of `{ name, minutes, done? }` |
| `length` | A number of minutes |

A type of your own needs `words`, which name it in a sentence, and `say`, which puts a value into words. `into` and `onto` give it verbs. `into: ["plan"]` allows “plan X into Y”, and `onto: ["color"]` allows “color Y with X”.

## Terminal commands

`bun run play` opens the prompt.

| Command | Effect |
|---|---|
| `help` | Shows example sentences |
| `objects` | Lists the kinds and everything made so far |
| `play` or `play music1` | Plays a tune through `afplay` on macOS or `aplay` on Linux |
| `save tune.wav` | Writes the last tune to a file, replacing a file of that name |
| `quit` | Leaves |

`bun run play "a sentence"` runs one sentence and exits with status 1 if it stops.

## Functions

`language()` returns these for the standard kinds. `language({ types, kinds })` returns them for yours.

| Function | Returns |
|---|---|
| `run(sentence, named?)` | The result. `sentence` is text, or a list of strings and objects. `named` holds objects that can be used by name |
| `read(text, named?)` | The words and objects in a sentence. Throws `NotationError` if a bracket cannot be read |
| `write(object)` | The object as text. Also accepts a list from `read` |
| `make(kind, id, data?)` | A new object. `kind` is the key, such as `tasks` |
| `connect(from, to, type?)` | The changed target, or why the two do not fit |
| `fits(kind, type?)` | The keys of the kinds this one could go into |
| `guide()` | Every kind with what it gives and takes |

The types `Kind`, `Type` and `Definition` in [`src/language.ts`](../src/language.ts) describe what a new kind or type can declare.
