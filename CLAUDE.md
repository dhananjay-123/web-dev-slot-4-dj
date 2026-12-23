# AlgoBlocks

A block-coding game that teaches algorithms. Read `docs/ARCHITECTURE.md` before changing the engine, and `docs/PLAN.md` for what's next.

## Commands

- `pnpm check`: lint, types and unit tests. Run before every commit.
- `pnpm build:e2e && pnpm e2e`: browser tests on four screen sizes. Run when `src/components`, `src/blocks` or `src/app` changes.
- Use pnpm only.

## Rules

- `src/engine` stays pure: no DOM, timers, randomness or `eval`.
- New behavior in the engine needs a test. New levels are data, not code.
- Design for a 390px phone first. Touch targets are at least 44px. Text never uses the pixel font for numbers: its 5 looks like an S.
- Colors come from the theme in `src/app/globals.css`, which follows the Open Source Code Camp site.
- Artwork is our own. Never copy textures, sounds or logos from Minecraft.
- Ask before adding a dependency. Prefer the platform.
- Next.js differs from older versions: check `node_modules/next/dist/docs` before using an API you aren't sure about.

## Git

- Commit after each finished step, and push to your own `claude/*` branch once `pnpm check` passes. Those branches don't deploy. Never push to `main` without being asked: that deploys.
- No secrets in the repo. New variables go in `.env.example` without values.

## Agents

- Every subagent runs on Opus.
- Work directly by default. Start a subagent only for a separate job: a fresh review, or levels that can be built side by side.
- Give it the exact files, the goal and a word limit for its report. Never two agents on the same file.
- The build loop is in `.claude/skills/build-loop`.
