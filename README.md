# AlgoBlocks

**DSA you can see, play and remember.**

![AlgoBlocks thumbnail](public/thumbnail.png)

AlgoBlocks is a blocky, pixel-style browser game where every level is a small campus problem. You snap together drag-and-drop logic blocks, press **Run**, and watch the scene act out your algorithm one step at a time. Hidden test cases check your answer, and wrong logic ends in a funny fail moment that shows exactly where it broke.

## Why

Many students in India clear a tough entrance exam and then get stuck on data structures, algorithms and competitive programming. Solutions make sense while reading them and are gone a week later. AlgoBlocks works on that gap:

- **See it:** every step of your algorithm is acted out, so an index or a loop is something you can watch.
- **Know when to use it:** after each win you get the idea, its time complexity, how to spot it and the classic mistake, with a quick check. Your blocks are also shown as C++, Python and JavaScript.
- **Keep it:** levels come back after 1, 3, 7, 16, 35 and 90 days, and you rebuild them from memory on an empty board.
- **Keep going:** streaks, badges, rankings and timed events.

> Built for Open Source Code Camp 2.0 (Web Dev, slot 4).

**Early prototype (one level):** https://claude.ai/artifact/3pDbykWG68pDVDBzcgqtCN

## How it works

1. **Read the problem.** For example: seat students in order of roll number, or find the fastest route to the 9 AM lab.
2. **Build a solution with blocks.** Loops, conditions and swaps are all blocks you tap or drag into place.
3. **Press Run.** The blocks are run step by step, and the characters on screen act out every move.
4. **Pass the hidden tests.** If any test fails, the game replays the step where your logic went wrong.

There are 30 levels. The first eight go from a single swap to selection sort. The next five are contest patterns with limits that slow answers don’t pass: running totals, two pointers, binary search, insertion sort and sliding window. Prefix sums, frequency counts and difference arrays follow. Then come stacks and queues in the canteen, up to matching brackets, and breadth-first search on a campus map, up to counting islands. The last pack is Dijkstra in a city with roads of different lengths, including rebuilding the path.

## Run it yourself

You need Node 22 and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

Then open http://localhost:3000. To work on accounts, rankings or the admin page, use `pnpm dev:full`, which needs no keys. [Setup](docs/SETUP.md) explains how to go live.

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js (App Router), TypeScript |
| Styling | Tailwind CSS |
| Block editor | Blockly |
| Running programs | Our own small interpreter, with no `eval` |
| Game scene | HTML Canvas, with pixel art made in code |
| Accounts and data | Supabase (Postgres with row level security), web push |
| Tests | Vitest and Playwright |

[How it works](docs/ARCHITECTURE.md) explains the parts, and [the plan](docs/PLAN.md) shows what's done and what's next.

## How to contribute

Each level is one JSON file, so adding a level is a small, self-contained first PR that needs no engine code. Other good places to help: pixel art, new worlds such as queues and maps, code export, hints, translations and accessibility.

Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). AlgoBlocks is not connected to Minecraft, Mojang or Microsoft, and uses only its own artwork.
