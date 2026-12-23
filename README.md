# AlgoBlocks

**Learn algorithms by playing them.**

![AlgoBlocks thumbnail](public/thumbnail.png)

AlgoBlocks is a blocky, pixel-style browser game where every level is a small campus problem. You snap together drag-and-drop logic blocks, press **Run**, and watch the scene act out your algorithm one step at a time. Hidden test cases check your answer, and wrong logic ends in a funny fail moment that shows exactly where it broke.

> Built for Open Source Code Camp 2.0 (Web Dev, slot 4).

**Early prototype (one level):** https://claude.ai/artifact/3pDbykWG68pDVDBzcgqtCN

## How it works

1. **Read the problem.** For example: seat students in order of roll number, or find the fastest route to the 9 AM lab.
2. **Build a solution with blocks.** Loops, conditions and swaps are all blocks you tap or drag into place.
3. **Press Run.** The blocks are run step by step, and the characters on screen act out every move.
4. **Pass the hidden tests.** If any test fails, the game replays the step where your logic went wrong.

The first eight levels go from a single swap to selection sort. BFS, Dijkstra and Floyd–Warshall are planned.

## Run it yourself

You need Node 22 and [pnpm](https://pnpm.io).

```sh
pnpm install
pnpm dev
```

Then open http://localhost:3000.

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js (App Router), TypeScript |
| Styling | Tailwind CSS |
| Block editor | Blockly |
| Running programs | Our own small interpreter, with no `eval` |
| Game scene | HTML Canvas, with pixel art made in code |
| Tests | Vitest and Playwright |

[How it works](docs/ARCHITECTURE.md) explains the parts, and [the plan](docs/PLAN.md) shows what's done and what's next.

## How to contribute

Each level is one JSON file, so adding a level is a small, self-contained first PR that needs no engine code. Other good places to help: pixel art, new worlds such as queues and maps, code export, hints, translations and accessibility.

Start with [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE). AlgoBlocks is not connected to Minecraft, Mojang or Microsoft, and uses only its own artwork.
