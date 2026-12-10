// FILE: infiniteCanvas.logic.test.ts
// Purpose: Verifies card/edge CRUD, viewport clamping, search, and persisted normalization.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  addCanvasCard,
  addCanvasEdge,
  createCanvasCard,
  createCanvasDocument,
  filterCanvasDocuments,
  moveCanvasCard,
  normalizeCanvasDocuments,
  removeCanvasCard,
  setCanvasViewport,
  updateCanvasCard,
} from "./infiniteCanvas.logic";

describe("infinite canvas logic", () => {
  it("creates cards with per-kind defaults", () => {
    const node = createCanvasCard({ id: "n", kind: "node", x: 10, y: 20 });
    expect(node).toMatchObject({ kind: "node", x: 10, y: 20, title: "Node", noteId: null });
    const text = createCanvasCard({ id: "t", kind: "text", x: 0, y: 0 });
    expect(text.width).toBeGreaterThan(node.width);
  });

  it("adds, moves, edits, and removes cards with their edges", () => {
    const canvas = createCanvasDocument({ id: "c", now: 1 });
    const first = createCanvasCard({ id: "a", kind: "text", x: 0, y: 0 });
    const second = createCanvasCard({ id: "b", kind: "node", x: 100, y: 0 });
    let next = addCanvasCard(canvas, first, 2);
    next = addCanvasCard(next, second, 3);
    next = addCanvasEdge(next, "a", "b", 4);
    next = moveCanvasCard(next, "a", 12.4, 8.6, 5);
    expect(next.cards[0]).toMatchObject({ x: 12, y: 9 });
    next = updateCanvasCard(next, "a", { title: "Notes", text: "hello" }, 6);
    expect(next.cards[0]).toMatchObject({ title: "Notes", text: "hello" });
    next = removeCanvasCard(next, "a", 7);
    expect(next.cards.map((card) => card.id)).toEqual(["b"]);
    expect(next.edges).toEqual([]);
  });

  it("rejects self, missing, and duplicate edges", () => {
    let canvas = createCanvasDocument({ id: "c", now: 1 });
    canvas = addCanvasCard(canvas, createCanvasCard({ id: "a", kind: "node", x: 0, y: 0 }), 1);
    canvas = addCanvasCard(canvas, createCanvasCard({ id: "b", kind: "node", x: 0, y: 0 }), 1);
    expect(addCanvasEdge(canvas, "a", "a", 2)).toBe(canvas);
    expect(addCanvasEdge(canvas, "a", "missing", 2)).toBe(canvas);
    const connected = addCanvasEdge(canvas, "a", "b", 2);
    expect(connected.edges).toHaveLength(1);
    expect(addCanvasEdge(connected, "a", "b", 3)).toBe(connected);
  });

  it("clamps the viewport zoom", () => {
    const canvas = createCanvasDocument({ id: "c", now: 1 });
    expect(setCanvasViewport(canvas, { x: 5, y: 6, zoom: 99 }).viewport).toEqual({
      x: 5,
      y: 6,
      zoom: 2.5,
    });
    expect(setCanvasViewport(canvas, { x: 0, y: 0, zoom: 0 }).viewport.zoom).toBe(0.25);
  });

  it("normalizes boards, cards, and edges", () => {
    const [canvas] = normalizeCanvasDocuments([
      {
        id: "c",
        name: "Board",
        createdAt: 1,
        updatedAt: 2,
        viewport: { x: 1, y: 2, zoom: 10 },
        cards: [
          { id: "a", kind: "text", x: 0, y: 0 },
          { id: "a", kind: "text" },
          { id: "bad", kind: "unknown" },
        ],
        edges: [
          { source: "a", target: "b" },
          { source: "a", target: "a" },
        ],
      },
      { id: "c", name: "duplicate" },
      "garbage",
    ]);
    expect(canvas?.cards.map((card) => card.id)).toEqual(["a"]);
    expect(canvas?.edges).toEqual([]);
    expect(canvas?.viewport.zoom).toBe(2.5);
    expect(normalizeCanvasDocuments("nope")).toEqual([]);
  });

  it("filters boards by name or card title", () => {
    let canvas = createCanvasDocument({ id: "c", now: 1, name: "Roadmap" });
    canvas = addCanvasCard(canvas, createCanvasCard({ id: "a", kind: "node", x: 0, y: 0 }), 2);
    expect(filterCanvasDocuments([canvas], "road").map((entry) => entry.id)).toEqual(["c"]);
    expect(filterCanvasDocuments([canvas], "node").map((entry) => entry.id)).toEqual(["c"]);
    expect(filterCanvasDocuments([canvas], "zzz")).toEqual([]);
  });
});
