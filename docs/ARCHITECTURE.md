# How it works

```
blocks ──convert──▶ program ──interpreter──▶ frames ──player──▶ scene
(Blockly JSON)      (plain data)             (every moment)     (canvas)
                         └──codegen──▶ Python / JavaScript
```

| Folder | Job | Knows about the browser? |
| --- | --- | --- |
| `src/engine` | Runs programs and judges them | No |
| `src/engine/worlds` | What exists in a level and what blocks can do there | No |
| `src/levels` | Level files, their format and the loader | No |
| `src/blocks` | Block shapes, toolbox and conversion | Only outside `convert.ts` |
| `src/components/scene` | Draws a world | Yes |
| `src/components/game` | The play screen | Yes |

**The main rule:** the engine never touches the screen, and the scene never decides anything. The interpreter runs the whole program at once and records each moment. The player only moves through that recording, which is why pausing, stepping and scrubbing are simple, and why levels are tested without a browser.

## Add an operation

Add an entry to `ops` in a world, such as `src/engine/worlds/row.ts`. Its `label` becomes the block's text. Return a new state, never change the old one, and throw `WorldError` with a friendly message for impossible requests. List its name under `ops` in a level to use it.

## Add a world

For problems that don't fit a row of students, such as queues or maps:

1. Write the world in `src/engine/worlds/`, with tests, and add it to `worlds/index.ts`.
2. Describe its levels in `src/levels/schema.ts`.
3. Draw it in `src/components/scene/` and add it to `scene/index.ts`.
4. Make a pack folder with `pack.json` and levels.

## Safety limits

A run stops after 4,000 recorded moments or 40,000 evaluations. Both matter: a loop can spin without recording anything.

## Speed

- Every page is static. Level files are read while building, so nothing is fetched to play.
- The block editor is loaded separately, so the page shows up before it.
- One animation loop drives each scene, and it doesn't draw while off screen.
- Zod runs only while building and testing.

## Later: accounts and leaderboards

Not built yet. When they are:

- **Storage:** everything goes through `src/lib/progress.ts`, so that is the file to extend. Playing without an account must keep working.
- **Database:** Supabase, with migrations in `supabase/migrations` and row level security on every table from the first migration.
- **Auth:** check the user on the server for every read and write. Hiding a button is not protection.
- **Scores:** never accept a score from the browser. Send the program, and run the same engine on the server.
- **Caching:** level pages stay static. Cache leaderboards for about a minute, and never cache anything personal in a shared cache.
