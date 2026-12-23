# Contributing

Thanks for helping! The easiest first contribution is a new level: one JSON file, no code.

## Set up

You need Node 22 and [pnpm](https://pnpm.io) (`corepack enable` gives you pnpm).

```sh
pnpm install
pnpm dev      # http://localhost:3000
pnpm check    # lint, types and tests
```

For browser tests, run `pnpm exec playwright install chromium` once, then `pnpm build && pnpm e2e`.

## Send a change

1. Comment on an issue to claim it, or open one first.
2. Fork the repo and make a branch.
3. Run `pnpm check`. If you changed how something looks, check it on a phone-sized screen too.
4. Open a pull request with one change in it. Add a screenshot for anything visual.

## Add a level

Copy a file in `src/levels/packs/01-rows/` and change it. The number in the file name sets the order, and the rest becomes the web address.

`maxActions` and `maxLooks` on a test rule out slow answers. Add a slow program to `src/levels/patterns.test.ts` to prove that it fails.

The `lesson` is what players keep: write the idea in one or two sentences, a real classic mistake, and questions that a wrong idea would get wrong.

| Field | What it is |
| --- | --- |
| `title`, `concept` | Its name and the idea it teaches |
| `story`, `task` | The scene, and what to do in one line |
| `hints` | One to four, from a nudge to nearly the answer |
| `blocks`, `ops`, `vars` | General blocks, world blocks and variables in the toolbox |
| `goal` | What solved means |
| `tests` | The first is on screen, the rest are secret |
| `starter` | Blocks already in place |
| `solution` | A correct answer. Players never receive it |
| `stars` | Most blocks and most steps for the extra stars |

`pnpm test` proves that the solution wins three stars, that the starter blocks don't already win, and that the toolbox has every block the solution needs. Pick secret tests that break lazy answers: another length, an already solved row, the answer in the first or last place.

## Add a block or a world

One definition in `src/engine/worlds/` gives you the block, its behavior and its code export. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Artwork

Only add art you made yourself or that has a license allowing it. No textures, sounds or logos from Minecraft or other games.

## Be kind

We follow the [Code of Conduct](CODE_OF_CONDUCT.md).
