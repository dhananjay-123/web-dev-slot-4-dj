"use client";

import * as Blockly from "blockly/core";
import { type Ref, useEffect, useImperativeHandle, useRef } from "react";
import { START, toWorkspace, type WorkspaceJson } from "@/blocks/convert";
import { defineBlocks, setVariables } from "@/blocks/define";
import { placeBlock } from "@/blocks/place";
import { makeTheme, RENDERER } from "@/blocks/theme";
import { toolboxBlocks } from "@/blocks/toolbox";
import type { World } from "@/engine/world";
import { worlds } from "@/engine/worlds";
import type { Level } from "@/levels/types";
import { loadWork, saveWork } from "@/lib/progress";

export interface BlockEditorHandle {
  read(): WorkspaceJson;
  reset(): void;
  undo(): void;
  /** Deletes the selected block. Returns false if nothing was selected. */
  removeSelected(): boolean;
}

interface Props {
  ref: Ref<BlockEditorHandle>;
  level: Level;
  /** Puts the toolbox at the bottom, for narrow screens. */
  compact: boolean;
  /** Block that is running now. */
  activeId?: string;
  /** Block that caused a mistake. */
  errorId?: string;
  onEdit: () => void;
  /** The blocks are in place and can be read. */
  onReady: () => void;
}

type AnyWorld = World<never, never, never>;
const allWorlds = Object.values(worlds) as unknown as AnyWorld[];

const save = (ws: Blockly.WorkspaceSvg) => Blockly.serialization.workspaces.save(ws) as WorkspaceJson;

/** Saved work can be damaged or from an older version. Fall back to the start. */
function load(ws: Blockly.WorkspaceSvg, level: Level, saved: WorkspaceJson | null) {
  if (saved) {
    try {
      Blockly.serialization.workspaces.load(saved, ws);
      if (ws.getTopBlocks(false).some((b) => b.type === START)) return;
    } catch {
      saveWork(level.slug, null);
    }
  }
  Blockly.serialization.workspaces.load(toWorkspace(level.starter), ws);
}

/** Zooms out a little if the program is wider than the space it has. */
function showAll(ws: Blockly.WorkspaceSvg) {
  const view = ws.getMetricsManager().getViewMetrics();
  const blocks = ws.getBlocksBoundingBox();
  const fit = (view.width - 24) / (blocks.right - blocks.left);
  ws.setScale(Math.max(0.6, Math.min(ws.scale, fit)));
  const { left, top } = ws.getBlocksBoundingBox();
  ws.scroll(12 - left * ws.scale, 12 - top * ws.scale);
}

export default function BlockEditor({ ref, level, compact, activeId, errorId, onEdit, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const workspace = useRef<Blockly.WorkspaceSvg>(null);
  const notify = useRef({ onEdit, onReady });
  useEffect(() => {
    notify.current = { onEdit, onReady };
  });

  useEffect(() => {
    const el = host.current!;
    defineBlocks(allWorlds);
    setVariables(level.vars);
    Blockly.Scrollbar.scrollbarThickness = 9;
    const ws = Blockly.inject(el, {
      renderer: RENDERER,
      theme: makeTheme(getComputedStyle(el).fontFamily),
      toolbox: {
        kind: "flyoutToolbox",
        contents: toolboxBlocks(level, worlds[level.world] as unknown as AnyWorld).map((b) => ({ kind: "block", ...b })),
      },
      horizontalLayout: compact,
      toolboxPosition: compact ? "end" : "start",
      media: "/blockly/",
      sounds: false,
      trashcan: false,
      move: { scrollbars: true, drag: true, wheel: true },
      zoom: { controls: false, wheel: false, pinch: true, startScale: compact ? 0.86 : 1, minScale: 0.5, maxScale: 1.6 },
      grid: { spacing: 32, length: 2, colour: "#2b4540", snap: false },
    });
    workspace.current = ws;
    // The toolbox is always a little smaller than the program.
    const toolbox = ws.getFlyout() as Blockly.Flyout;
    toolbox.getFlyoutScale = () => (compact ? 0.72 : el.clientHeight < 420 ? 0.62 : 0.85);
    toolbox.reflow();
    ws.resize();
    load(ws, level, loadWork(level.slug));
    showAll(ws);
    ws.clearUndo();
    // Touching the toolbox clears the selection, so remember the last block used.
    let anchor: string | null = null;
    ws.addChangeListener((e) => {
      if (e.type === Blockly.Events.SELECTED) anchor = (e as Blockly.Events.Selected).newElementId ?? anchor;
      else if (e.type === Blockly.Events.CLICK && (e as Blockly.Events.Click).targetType === "workspace") anchor = null;
    });
    toolbox.getWorkspace().addChangeListener((e) => {
      if (e.type !== Blockly.Events.CLICK) return;
      const id = (e as Blockly.Events.Click).blockId;
      const block = id && toolbox.getWorkspace().getBlockById(id);
      if (!block) return;
      const state = Blockly.serialization.blocks.save(block.getRootBlock(), { addCoordinates: false });
      if (state) anchor = placeBlock(ws, withoutIds(state), anchor);
    });

    // Events arrive late: the ones from loading must not count as edits.
    let loaded = false;
    ws.addChangeListener((e) => {
      if (e.type === Blockly.Events.FINISHED_LOADING) {
        if (!loaded) notify.current.onReady();
        loaded = true;
      } else if (loaded && !e.isUiEvent) {
        saveWork(level.slug, save(ws));
        notify.current.onEdit();
      }
    });

    const sizes = new ResizeObserver(() => Blockly.svgResize(ws));
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      workspace.current = null;
      ws.dispose();
    };
  }, [level, compact]);

  useEffect(() => {
    workspace.current?.highlightBlock(activeId ?? null);
  }, [activeId]);

  useEffect(() => {
    const block = errorId ? workspace.current?.getBlockById(errorId) : null;
    if (!block) return;
    const root = (block as Blockly.BlockSvg).getSvgRoot();
    root.classList.add("block-error");
    workspace.current?.centerOnBlock(block.id, true);
    return () => root.classList.remove("block-error");
  }, [errorId]);

  useImperativeHandle(ref, () => ({
    read: () => (workspace.current ? save(workspace.current) : {}),
    reset() {
      const ws = workspace.current;
      if (!ws) return;
      saveWork(level.slug, null);
      Blockly.serialization.workspaces.load(toWorkspace(level.starter), ws);
      showAll(ws);
    },
    undo: () => workspace.current?.undo(false),
    removeSelected() {
      const block = Blockly.getSelected();
      if (!(block instanceof Blockly.BlockSvg) || !block.isDeletable() || block.isShadow()) return false;
      block.checkAndDelete();
      return true;
    },
  }));

  return <div ref={host} className="absolute inset-0 font-sans" data-testid="editor" />;
}

/** Copies from the toolbox must get ids of their own. */
function withoutIds<T>(state: T): T {
  return JSON.parse(JSON.stringify(state, (key, value) => (key === "id" ? undefined : value)));
}
