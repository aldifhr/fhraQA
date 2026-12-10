// FILE: excalidraw.logic.test.ts
// Purpose: Verifies drawing creation, scene saves, renaming, ordering, search, and
//          persisted-state normalization.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  applyDrawScene,
  createDrawDocument,
  DEFAULT_DRAWING_NAME,
  deleteDrawDocument,
  filterDrawDocuments,
  normalizeDrawDocuments,
  renameDrawDocument,
  resolveActiveDrawingId,
  sortDrawDocuments,
  toDrawScene,
  type DrawDocument,
} from "./excalidraw.logic";

function drawing(overrides: Partial<DrawDocument> & { id: string }): DrawDocument {
  return {
    id: overrides.id,
    name: overrides.name ?? overrides.id,
    elements: overrides.elements ?? [],
    appState: overrides.appState ?? {},
    files: overrides.files ?? {},
    createdAt: overrides.createdAt ?? 0,
    updatedAt: overrides.updatedAt ?? 0,
  };
}

describe("excalidraw logic", () => {
  it("creates a blank drawing with a fallback name", () => {
    expect(createDrawDocument({ id: "a", now: 5 })).toEqual({
      id: "a",
      name: DEFAULT_DRAWING_NAME,
      elements: [],
      appState: {},
      files: {},
      createdAt: 5,
      updatedAt: 5,
    });
    expect(createDrawDocument({ id: "b", now: 5, name: "  Sketch  " }).name).toBe("Sketch");
  });

  it("keeps only serializable scene fields", () => {
    expect(
      toDrawScene({
        elements: [1, 2],
        appState: { gridSize: 20 },
        files: { f: { dataURL: "data:image/png;base64,xx" } },
      }),
    ).toEqual({
      elements: [1, 2],
      appState: { gridSize: 20 },
      files: { f: { dataURL: "data:image/png;base64,xx" } },
    });
    expect(toDrawScene({})).toEqual({ elements: [], appState: {}, files: {} });
  });

  it("applies a scene to one drawing and stamps its edit time", () => {
    const drawings = [drawing({ id: "a" }), drawing({ id: "b" })];
    const next = applyDrawScene(
      drawings,
      "b",
      { elements: [{ id: "el" }], appState: { gridSize: 10 }, files: {} },
      42,
    );
    expect(next[1]).toMatchObject({
      id: "b",
      elements: [{ id: "el" }],
      appState: { gridSize: 10 },
      updatedAt: 42,
    });
    expect(next[0]).toBe(drawings[0]);
    expect(applyDrawScene(drawings, "missing", toDrawScene({}), 1)).toEqual(drawings);
  });

  it("renames and deletes by id", () => {
    const drawings = [drawing({ id: "a", name: "One" }), drawing({ id: "b" })];
    expect(renameDrawDocument(drawings, "a", "Renamed")[0]?.name).toBe("Renamed");
    expect(renameDrawDocument(drawings, "a", "   ")[0]?.name).toBe(DEFAULT_DRAWING_NAME);
    expect(deleteDrawDocument(drawings, "a").map((entry) => entry.id)).toEqual(["b"]);
    expect(deleteDrawDocument(drawings, "missing")).toEqual(drawings);
  });

  it("orders newest edits first and filters by name", () => {
    const drawings = [
      drawing({ id: "old", name: "Diagram", updatedAt: 1 }),
      drawing({ id: "new", name: "Sketch", updatedAt: 9 }),
    ];
    expect(sortDrawDocuments(drawings).map((entry) => entry.id)).toEqual(["new", "old"]);
    expect(filterDrawDocuments(drawings, "dia").map((entry) => entry.id)).toEqual(["old"]);
    expect(filterDrawDocuments(drawings, "  ").map((entry) => entry.id)).toEqual(["old", "new"]);
  });

  it("normalizes persisted drawings and drops malformed or duplicate entries", () => {
    const normalized = normalizeDrawDocuments([
      { id: "a", name: "A", updatedAt: 3, createdAt: 1 },
      { id: "a", name: "duplicate" },
      { id: "", name: "no id" },
      { id: "b", elements: "nope", appState: [], files: null, createdAt: 2 },
      "garbage",
    ]);
    expect(normalized.map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(normalized[1]).toMatchObject({
      name: DEFAULT_DRAWING_NAME,
      elements: [],
      appState: {},
      files: {},
      createdAt: 2,
      updatedAt: 2,
    });
    expect(normalizeDrawDocuments("nope")).toEqual([]);
  });

  it("resolves the active drawing to the remembered one or the most recent", () => {
    const drawings = [drawing({ id: "new", updatedAt: 9 }), drawing({ id: "old", updatedAt: 1 })];
    expect(resolveActiveDrawingId(drawings, "old")).toBe("old");
    expect(resolveActiveDrawingId(drawings, "gone")).toBe("new");
    expect(resolveActiveDrawingId([], "gone")).toBeNull();
  });
});
