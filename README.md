# AlgoBlocks

**Learn algorithms by playing them.**

![AlgoBlocks thumbnail](public/thumbnail.png)

AlgoBlocks is a blocky, pixel-style browser game where every level is a small campus problem. You snap together drag-and-drop logic blocks, press **Run**, and watch the scene act out your algorithm one step at a time. Hidden test cases check your answer, and wrong logic ends in a funny fail moment that shows exactly where it broke.

> Built for Open Source Code Camp 2.0 (Web Dev, slot 4).

**Live demo (one-level prototype, "Seat sort"):** https://claude.ai/artifact/3pDbykWG68pDVDBzcgqtCN

## How it works

1. **Read the problem.** For example: seat students in order of roll number, or find the fastest route to the 9 AM lab.
2. **Build a solution with blocks.** Loops, conditions, swaps, queues and graph moves are all blocks you drag into place.
3. **Press Run.** The blocks are run step by step, and the characters on screen act out every move.
4. **Pass the hidden tests.** If any test fails, the game replays the step where your logic went wrong.

Levels grow from loops and simple sorting up to BFS, Dijkstra and Floyd–Warshall.

## Tech stack

| Part | Choice |
| --- | --- |
| Framework | Next.js (App Router), TypeScript |
| Styling | Tailwind CSS |
| Block editor | Blockly |
| Step-by-step execution | JS-Interpreter |
| Game scene | Phaser / HTML Canvas |
| Accounts, progress, leaderboards | Supabase |

## Roadmap

- [ ] Project setup (Next.js, Tailwind, lint and CI)
- [ ] Blockly workspace with a starter block pack (loops, conditions, variables, swap)
- [ ] Step-by-step runner that highlights the current block
- [ ] Pixel scene renderer for the first level ("Seat sort")
- [ ] Level format as JSON, with hidden test cases
- [ ] Level pack 1: loops and sorting
- [ ] Level pack 2: stacks, queues and BFS
- [ ] Level pack 3: shortest paths (Dijkstra, Floyd–Warshall)
- [ ] Sign-in, saved progress and leaderboards
- [ ] Visual level editor
- [ ] Show blocks as Python / JavaScript / C++ code

## How to contribute

Each level is one JSON file, so adding a level is a small, self-contained first PR that needs no engine code. Good places to help:

- **New levels:** write a campus problem, its starting state and its hidden tests.
- **Level editor:** a visual tool for building levels without writing JSON.
- **Block packs:** stacks, queues, graphs and more.
- **Pixel art:** characters, tiles and fail animations.
- **Code export:** show a player's blocks as Python, JavaScript or C++.
- **Hints, translations and accessibility.**
- **Bug fixes and tests.**

To get started, comment on an issue saying what you'd like to take (or open a new one), then fork the repo and send a PR. Issues will be labelled by difficulty once the base project is in place.
