---
name: build-loop
description: Build the next item of the AlgoBlocks plan from start to finish. Use when asked to continue, build the next feature or run the loop.
---
Repeat for each item, in the order of `docs/PLAN.md`:

1. **Aim.** Write down in one or two lines what must be true when it's done.
2. **Build.** Work directly. Engine first with tests, then the screen.
3. **Check.** `pnpm check`. For visible changes, also `pnpm build && pnpm e2e`, and look at phone and desktop screenshots.
4. **Review.** Once per finished stage, not per commit: one `reviewer` agent, given the diff range. Add one `playtester` if the play screen changed.
5. **Fix** what is real, then check again.
6. **Save.** Tick the item in `docs/PLAN.md` and commit. Push to your branch.

Stop and ask when: the same check fails three times, a new dependency or paid service is needed, or a choice changes what players see in a big way.
