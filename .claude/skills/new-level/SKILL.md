---
name: new-level
description: Add one or more levels to AlgoBlocks. Use when asked for a new level, puzzle or algorithm.
---
1. Pick the world: `row`, `canteen` (queue and stack), `campus` (map and BFS) or `city` (roads with lengths). If no world fits, stop and propose a new one, following `docs/ARCHITECTURE.md`.
2. Follow "Add a level" in `CONTRIBUTING.md`. For four or more levels in separate packs, use one `level-author` agent per pack.
3. Run `pnpm exec vitest run src/levels`, and set the star limits from a good solution.
4. Win the level once in the browser at phone size.
5. Commit and push to your branch.
