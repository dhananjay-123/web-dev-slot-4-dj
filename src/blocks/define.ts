import * as Blockly from "blockly/core";
import * as En from "blockly/msg/en";
import type { World, WorldOp } from "@/engine/world";
import { OP_PREFIX, START } from "./convert";

const COMPARE = [["=", "=="], ["≠", "!="], ["<", "<"], ["≤", "<="], [">", ">"], ["≥", ">="]];

/** Variable names of the open level. Blocks read this when their menu opens. */
let variables: string[] = ["i"];
export const setVariables = (names: string[]) => {
  variables = names.length ? names : ["i"];
};

const variableField = { type: "field_dropdown", name: "VAR", options: [["i", "i"]] };
const num = (name: string) => ({ type: "input_value", name, check: "Number" });
const bool = (name: string) => ({ type: "input_value", name, check: "Boolean" });
const inside = (name: string) => ({ type: "input_statement", name });
const statement = { previousStatement: null, nextStatement: null, inputsInline: true };

const LOGIC = [
  { type: START, message0: "when I press Run", nextStatement: null, style: "start", tooltip: "Your program starts here." },
  { ...statement, type: "ab_repeat", message0: "repeat %1 times", args0: [num("TIMES")], message1: "%1", args1: [inside("DO")], style: "loop", tooltip: "Do the blocks inside again and again." },
  { ...statement, type: "ab_count", message0: "count %1 from %2 to %3", args0: [variableField, num("FROM"), num("TO")], message1: "%1", args1: [inside("DO")], style: "loop", tooltip: "Do the blocks inside once for each number." },
  { ...statement, type: "ab_while", message0: "while %1", args0: [bool("COND")], message1: "%1", args1: [inside("DO")], style: "loop", tooltip: "Keep going for as long as the answer is yes." },
  { ...statement, type: "ab_if", message0: "if %1", args0: [bool("COND")], message1: "%1", args1: [inside("THEN")], style: "logic", tooltip: "Do the blocks inside only if the answer is yes." },
  { ...statement, type: "ab_if_else", message0: "if %1", args0: [bool("COND")], message1: "%1", args1: [inside("THEN")], message2: "else %1", args2: [inside("ELSE")], style: "logic", tooltip: "Do the first part if yes, the second part if no." },
  { ...statement, type: "ab_set", message0: "set %1 to %2", args0: [variableField, num("VALUE")], style: "variable", tooltip: "Remember a number." },
  { ...statement, type: "ab_change", message0: "change %1 by %2", args0: [variableField, num("BY")], style: "variable", tooltip: "Add to a number you remembered." },
  { type: "ab_var", message0: "%1", args0: [variableField], output: "Number", style: "variable", tooltip: "The number you remembered." },
  { type: "ab_number", message0: "%1", args0: [{ type: "field_number", name: "NUM", value: 1, min: -999, max: 999, precision: 1 }], output: "Number", style: "math" },
  { type: "ab_math", message0: "%1 %2 %3", args0: [num("A"), { type: "field_dropdown", name: "OP", options: [["+", "+"], ["-", "-"], ["×", "*"], ["÷", "/"]] }, num("B")], output: "Number", inputsInline: true, style: "math", tooltip: "Whole-number maths. 7 ÷ 2 is 3." },
  { type: "ab_compare", message0: "%1 %2 %3", args0: [num("A"), { type: "field_dropdown", name: "OP", options: COMPARE }, num("B")], output: "Boolean", inputsInline: true, style: "logic", tooltip: "Compare two numbers." },
  { type: "ab_logic", message0: "%1 %2 %3", args0: [bool("A"), { type: "field_dropdown", name: "OP", options: [["and", "and"], ["or", "or"]] }, bool("B")], output: "Boolean", inputsInline: true, style: "logic", tooltip: "Combine two questions." },
  { type: "ab_not", message0: "not %1", args0: [bool("A")], output: "Boolean", inputsInline: true, style: "logic", tooltip: "Turns yes into no, and no into yes." },
];

/** World blocks are made from the engine's own definitions. */
function opBlock(op: WorldOp<never>) {
  const shape = op.kind === "action" ? statement : { output: op.kind === "number" ? "Number" : "Boolean", inputsInline: true };
  return {
    ...shape,
    type: OP_PREFIX + op.name,
    message0: op.label,
    args0: op.args.map((_, i) => num(`ARG${i}`)),
    style: "world",
    tooltip: op.tooltip,
  };
}

const withVariables = (json: object) => ({
  ...json,
  ...("args0" in json && (json.args0 as object[]).includes(variableField) ? { extensions: ["ab_variables"] } : {}),
});

let ready = false;

export function defineBlocks(allWorlds: readonly World<never, never, never>[]) {
  if (ready) return;
  ready = true;
  const { default: messages, ...named } = En as unknown as Record<string, unknown> & { default?: Record<string, string> };
  Blockly.setLocale({ ...(messages ?? {}), ...named } as Record<string, string>);
  // In the toolbox a whole block is one target: tapping its number adds the
  // block, instead of opening a keyboard.
  Blockly.Field.prototype.isClickableInFlyout = () => false;
  // Blockly's own range suits a mouse. Thumbs need more room.
  Blockly.config.snapRadius = 64;
  Blockly.config.connectingSnapRadius = 80;
  Blockly.Extensions.register("ab_variables", function (this: Blockly.Block) {
    const field = this.getField("VAR") as Blockly.FieldDropdown;
    const input = field.getParentInput();
    const at = input.fieldRow.indexOf(field);
    input.removeField("VAR");
    input.insertFieldAt(at, new Blockly.FieldDropdown(() => variables.map((v) => [v, v])), "VAR");
  });
  // Worlds may share a block, such as `answer`. A test checks that it is the same everywhere.
  const ops = new Map(allWorlds.flatMap((w) => w.ops.map((op) => [op.name, op])));
  Blockly.defineBlocksWithJsonArray([...LOGIC.map(withVariables), ...[...ops.values()].map(opBlock)]);
}
