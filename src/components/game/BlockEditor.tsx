"use client";

import * as Blockly from "blockly/core";
import { type Ref, useEffect, useImperativeHandle, useRef, useState } from "react";
import { START, toProgram, toWorkspace, type WorkspaceJson } from "@/blocks/convert";
import { defineBlocks, setVariables } from "@/blocks/define";
import { placeBlock } from "@/blocks/place";
import { makeTheme, RENDERER } from "@/blocks/theme";
import { toolboxBlocks } from "@/blocks/toolbox";
import type { Program } from "@/engine/ast";
import type { World } from "@/engine/world";
import { worlds } from "@/engine/worlds";
import type { Level } from "@/levels/types";
import { loadWork, saveWork } from "@/lib/progress";

export interface BlockEditorHandle {
  read(): Program;
  reset(): void;
  undo(): void;
  /** Deletes the last block touched. Returns false if there is none. */
  removeSelected(): boolean;
}

interface Props {
  ref: Ref<BlockEditorHandle>;
  level: Level;
  /** Start with nothing and save nothing: the player is recalling the answer. */
  fromMemory: boolean;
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
function load(ws: Blockly.WorkspaceSvg, level: Level, starter: Program, saved: WorkspaceJson | null) {
  if (saved) {
    try {
      Blockly.serialization.workspaces.load(saved, ws);
      if (ws.getTopBlocks(false).some((b) => b.type === START)) return;
    } catch {
      saveWork(level.slug, null);
    }
  }
  Blockly.serialization.workspaces.load(toWorkspace(starter), ws);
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

export default function BlockEditor({ ref, level, fromMemory, compact: wanted, activeId, errorId, onEdit, onReady }: Props) {
  const host = useRef<HTMLDivElement>(null);
  /**
   * The layout in use. A new layout means a new editor, and Blockly reports a
   * tap one frame late. Waiting in the same queue lets that tap arrive first.
   */
  const [compact, setCompact] = useState(wanted);
  useEffect(() => {
    if (wanted === compact) return;
    let timer = 0;
    const frame = requestAnimationFrame(() => {
      timer = window.setTimeout(() => setCompact(wanted));
    });
    return () => {
      cancelAnimationFrame(frame);
      clearTimeout(timer);
    };
  }, [wanted, compact]);
  const workspace = useRef<Blockly.WorkspaceSvg>(null);
  /** Last block touched. Buttons take the focus, which clears Blockly's own selection. */
  const anchor = useRef<string | null>(null);
  /** Work from before the layout changed, in case it couldn't be stored. */
  const kept = useRef<WorkspaceJson | null>(null);
  /** The program as last read, to tell real edits from moved blocks. */
  const lastRead = useRef("");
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
      // Edit numbers in place on phones too, not in a browser pop-up.
      modalInputs: false,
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
    load(ws, level, fromMemory ? [] : level.starter, kept.current ?? (fromMemory ? null : loadWork(level.slug)));
    showAll(ws);
    ws.clearUndo();
    /** The work as last stored, to notice edits that weren't reported yet when the editor closes. */
    let stored = JSON.stringify(save(ws));
    const store = () => {
      const work = save(ws);
      const text = JSON.stringify(work);
      if (!fromMemory && text !== stored) saveWork(level.slug, work);
      stored = text;
      return work;
    };
    ws.addChangeListener((e) => {
      if (e.type === Blockly.Events.SELECTED) anchor.current = (e as Blockly.Events.Selected).newElementId ?? anchor.current;
      else if (e.type === Blockly.Events.CLICK && (e as Blockly.Events.Click).targetType === "workspace") anchor.current = null;
    });
    toolbox.getWorkspace().addChangeListener((e) => {
      if (e.type !== Blockly.Events.CLICK) return;
      const id = (e as Blockly.Events.Click).blockId;
      const block = id && toolbox.getWorkspace().getBlockById(id);
      if (!block) return;
      const state = Blockly.serialization.blocks.save(block.getRootBlock(), { addCoordinates: false });
      if (state) anchor.current = placeBlock(ws, withoutIds(state), anchor.current);
    });

    // Events arrive late: the ones from loading must not count as edits.
    let loaded = false;
    ws.addChangeListener((e) => {
      if (e.type === Blockly.Events.FINISHED_LOADING) {
        if (!loaded) notify.current.onReady();
        loaded = true;
      } else if (loaded && !e.isUiEvent) {
        if (JSON.stringify(toProgram(store())) !== lastRead.current) notify.current.onEdit();
      }
    });

    // Every field that can be typed in is a number: ask for the number keyboard.
    const numberKeyboard = (e: FocusEvent) => {
      if (e.target instanceof HTMLInputElement && e.target.classList.contains("blocklyHtmlInput")) e.target.inputMode = "numeric";
    };
    document.addEventListener("focusin", numberKeyboard);

    const sizes = new ResizeObserver(() => Blockly.svgResize(ws));
    sizes.observe(el);
    return () => {
      sizes.disconnect();
      document.removeEventListener("focusin", numberKeyboard);
      workspace.current = null;
      kept.current = store();
      ws.dispose();
    };
  }, [level, fromMemory, compact]);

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
    read() {
      if (!workspace.current) return [];
      // Finish any number that is still being typed.
      Blockly.hideChaff();
      const program = toProgram(save(workspace.current));
      lastRead.current = JSON.stringify(program);
      return program;
    },
    reset() {
      const ws = workspace.current;
      if (!ws) return;
      if (!fromMemory) saveWork(level.slug, null);
      anchor.current = null;
      Blockly.serialization.workspaces.load(toWorkspace(fromMemory ? [] : level.starter), ws, { recordUndo: true });
      showAll(ws);
    },
    undo: () => workspace.current?.undo(false),
    removeSelected() {
      const touched = anchor.current ? workspace.current?.getBlockById(anchor.current) : null;
      const block = touched?.isShadow() ? touched.getParent() : touched;
      if (!block?.isDeletable()) return false;
      anchor.current = block.getParent()?.id ?? null;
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
