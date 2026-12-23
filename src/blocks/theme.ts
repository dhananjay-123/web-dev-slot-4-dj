import * as Blockly from "blockly/core";

/** White text on each of these passes WCAG AA. */
const COLORS = {
  start: "#b0442c",
  world: "#26803a",
  loop: "#b35a0c",
  logic: "#1c6fb8",
  math: "#7a45c4",
  variable: "#b8356b",
};

/** Square corners everywhere, like building blocks. */
class PixelConstants extends Blockly.zelos.ConstantProvider {
  constructor() {
    super();
    this.CORNER_RADIUS = 1;
    this.FIELD_BORDER_RECT_RADIUS = 0;
    this.NOTCH_OFFSET_LEFT = 12;
  }

  override shapeFor(connection: Blockly.RenderedConnection) {
    const value = connection.type === Blockly.ConnectionType.INPUT_VALUE || connection.type === Blockly.ConnectionType.OUTPUT_VALUE;
    return value && this.SQUARED ? this.SQUARED : super.shapeFor(connection);
  }
}

class PixelRenderer extends Blockly.zelos.Renderer {
  protected override makeConstants_() {
    return new PixelConstants();
  }
}

export const RENDERER = "algoblocks";
let registered = false;

export function makeTheme(fontFamily: string): Blockly.Theme {
  if (!registered) {
    Blockly.blockRendering.register(RENDERER, PixelRenderer);
    registered = true;
  }
  const theme = new Blockly.Theme(
    "algoblocks",
    Object.fromEntries(Object.entries(COLORS).map(([name, colourPrimary]) => [name, { colourPrimary, hat: name === "start" ? "cap" : "" }])),
    {},
    {
      workspaceBackgroundColour: "#132124",
      flyoutBackgroundColour: "#1d3029",
      flyoutForegroundColour: "#f4f1df",
      flyoutOpacity: 1,
      scrollbarColour: "#5d7f6b",
      scrollbarOpacity: 0.7,
      insertionMarkerColour: "#f4f1df",
      insertionMarkerOpacity: 0.45,
    },
  );
  theme.setFontStyle({ family: fontFamily, weight: "600", size: 12.5 });
  return theme;
}
