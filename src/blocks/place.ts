import * as Blockly from "blockly/core";
import { START } from "./convert";

type Block = Blockly.BlockSvg;

/**
 * Tap to add. Puts a new block where it most likely belongs, so nobody has to
 * drag on a small screen: statements go inside or after the selected block,
 * and values go into the first slot that fits. Returns the new block's id.
 */
export function placeBlock(workspace: Blockly.WorkspaceSvg, state: Blockly.serialization.blocks.State, anchorId: string | null): string {
  const found = anchorId ? workspace.getBlockById(anchorId) : null;
  const anchor = found?.isShadow() ? found.getParent() : found;
  Blockly.Events.setGroup(true);
  try {
    const block = Blockly.serialization.blocks.append(state, workspace, { recordUndo: true }) as Block;
    const joined = block.outputConnection ? joinValue(block, anchor, workspace) : joinStatement(block, anchor, workspace);
    if (!joined) {
      const view = workspace.getMetricsManager().getViewMetrics(true);
      const at = block.getRelativeToSurfaceXY();
      block.moveBy(view.left + view.width * 0.35 - at.x, view.top + view.height * 0.4 - at.y);
    }
    Blockly.common.setSelected(block);
    workspace.scrollBoundsIntoView(block.getBoundingRectangle(), 16);
    return block.id;
  } finally {
    Blockly.Events.setGroup(false);
  }
}

function joinStatement(block: Block, anchor: Block | null, workspace: Blockly.WorkspaceSvg): boolean {
  let at = anchor;
  // A selected value belongs to a statement: use that one.
  while (at?.outputConnection) at = at.getParent();
  // Blocks that aren't part of the program are no place to build on.
  if (at && at.getRootBlock().type === START) {
    if (at.type === START) return joinStatement(block, null, workspace);
    const inner = at.inputList.find((i) => i.connection?.type === Blockly.ConnectionType.NEXT_STATEMENT)?.connection;
    if (inner && !inner.targetBlock()) return tryConnect(inner, block.previousConnection);
    return tryConnect(at.nextConnection, block.previousConnection);
  }
  const start = workspace.getTopBlocks(false).find((b) => b.type === START);
  return tryConnect(start?.lastConnectionInStack(false) ?? null, block.previousConnection);
}

function joinValue(block: Block, anchor: Block | null, workspace: Blockly.WorkspaceSvg): boolean {
  const start = workspace.getTopBlocks(false).find((b) => b.type === START);
  const candidates = [...(anchor?.getDescendants(true) ?? []), ...(start?.getDescendants(true) ?? [])];
  // Empty slots first, then slots that only hold a plain number.
  for (const wantEmpty of [true, false]) {
    for (const b of candidates) {
      if (b === block || b.isShadow()) continue;
      for (const { connection } of b.inputList) {
        if (connection?.type !== Blockly.ConnectionType.INPUT_VALUE) continue;
        const inside = connection.targetBlock();
        if (wantEmpty ? inside : !inside?.isShadow()) continue;
        if (tryConnect(connection, block.outputConnection)) return true;
      }
    }
  }
  return false;
}

function tryConnect(a: Blockly.Connection | null, b: Blockly.Connection | null): boolean {
  if (!a || !b || !a.getConnectionChecker().canConnect(a, b, false)) return false;
  a.connect(b);
  return true;
}
