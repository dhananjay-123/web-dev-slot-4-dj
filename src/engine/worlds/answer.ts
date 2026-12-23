import type { WorldOp } from "../world";

/** Shared by every world whose levels can ask for a number. */
export const answerOp = <S extends { answer: number | null }>(): WorldOp<S> => ({
  name: "answer",
  label: "answer %1",
  tooltip: "Give this number as your answer.",
  kind: "action",
  args: [{ name: "number", default: 0 }],
  run: (state, [n]) => ({ state: { ...state, answer: n } }),
});
