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

There are four: `row` (students in seats, with optional notes under them and ranges to ask about), `canteen` (a queue, a stack and a table), `campus` (a map of rooms with a queue) and `city` (places, roads with lengths, and open places as a priority queue). For problems that fit none of them:

1. Write the world in `src/engine/worlds/`, with tests, and add it to `worlds/index.ts`.
2. Describe its levels in `src/levels/schema.ts`.
3. Draw it in `src/components/scene/` and add it to `scene/index.ts`.
4. On a map, only variables listed in `ROOM_VARIABLES` in `scene/campus.ts` or `PLACE_VARIABLES` in `scene/city.ts` are shown as signs. Others are shown as values.
5. Make a pack folder with `pack.json` and levels.

## Safety limits

A run stops after 4,000 recorded moments or 40,000 evaluations. Both matter: a loop can spin without recording anything.

## Speed

- Pages for playing are static. Level files are read while building, so nothing is fetched to play.
- The block editor is loaded separately, so the page shows up before it.
- One animation loop drives each scene, and it doesn't draw while off screen.
- Zod runs only while building, testing and on the server, never in the browser.

## Learning and revising

- Each level has a `lesson`: the idea, its time complexity, how to recognize it, the classic mistake and a short quiz. It appears after a win.
- `src/lib/review.ts` decides when a level comes back: after 1, 3, 7, 16, 35 and 90 days. `/revise/<level>` starts with an empty board.
- Only a revision that is due and solved without looking counts as remembered. "I forgot" starts again at one day.
- `src/lib/stats.ts` works out points, titles, streaks, the calendar and badges. It is pure, and used for both your own and public profiles.

## Accounts

Playing never needs one. `src/lib/progress.ts` keeps everything in the browser, and signing in sends winning programs along. Without the Supabase variables the site shows "opens soon" and works the same otherwise.

| Path | What happens |
| --- | --- |
| Sign in | `/auth/sign-in` → GitHub → Supabase → `/auth/callback` sets the session cookie |
| Win a level | Browser sends the **program** to `/api/solves`. The server runs it with the same engine and saves the score it got itself |
| Ranking | Database views, read by pages that are cached for a minute |
| News and events | An admin writes them at `/admin`. Publishing refreshes the cached pages right away |
| Push | The admin sends an announcement once. The server encrypts it for each device, and devices that no longer exist are removed |

Rules to keep:

- **Database rights:** every table has row level security from its first migration, with a test that tries to break it in `supabase/platform.test.ts`. Tables start with no rights at all.
- **The secret key** skips those rules. Only `serverDb()` uses it, and only for scores, devices and marking a push as sent.
- **Admins** are a separate table that no request can change. Every action checks again on the server; hiding a button is not protection.
- **Events** count only results made while they run, so everyone starts from zero.
- **Limits:** 500 checked solutions a day for each player, 60,000 characters a request, 10 devices.
- **Caching:** never cache anything personal in a shared cache. `/api/me` is `no-store`.

`scripts/local-platform.mjs` stands in for Supabase during development and in browser tests. It runs the real migrations, but it only knows the requests this app makes. Try new kinds of queries on a real project too.
