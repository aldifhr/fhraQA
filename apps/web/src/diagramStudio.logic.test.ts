// FILE: diagramStudio.logic.test.ts
// Purpose: Verifies Diagram Studio templates, document updates, search, and normalization.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  createDiagramDocument,
  DEFAULT_DIAGRAM_NAME,
  deleteDiagramDocument,
  filterDiagramDocuments,
  normalizeDiagramDocuments,
  resolveActiveDiagramId,
  templateForKind,
  updateDiagramDocument,
} from "./diagramStudio.logic";

describe("diagram studio logic", () => {
  it("creates a diagram from the template of its kind", () => {
    const diagram = createDiagramDocument({ id: "a", now: 5, kind: "sequence" });
    expect(diagram.name).toBe(DEFAULT_DIAGRAM_NAME);
    expect(diagram.kind).toBe("sequence");
    expect(diagram.source).toBe(templateForKind("sequence").source);
    expect(createDiagramDocument({ id: "b", now: 1, name: "  Plan  " }).name).toBe("Plan");
  });

  it("updates name, kind, and source and stamps the edit time", () => {
    const diagram = createDiagramDocument({ id: "a", now: 1 });
    const next = updateDiagramDocument(
      [diagram],
      "a",
      { name: "Flow", kind: "state", source: "stateDiagram-v2" },
      9,
    );
    expect(next[0]).toMatchObject({
      name: "Flow",
      kind: "state",
      source: "stateDiagram-v2",
      updatedAt: 9,
    });
    expect(updateDiagramDocument(next, "a", { name: "Flow" }, 20)[0]?.updatedAt).toBe(9);
    expect(updateDiagramDocument(next, "missing", { name: "x" }, 20)).toEqual(next);
  });

  it("searches names and source and deletes by id", () => {
    const one = createDiagramDocument({ id: "a", now: 1, name: "Auth flow" });
    const two = createDiagramDocument({ id: "b", now: 2, kind: "er" });
    expect(filterDiagramDocuments([one, two], "auth").map((entry) => entry.id)).toEqual(["a"]);
    expect(filterDiagramDocuments([one, two], "erDiagram").map((entry) => entry.id)).toEqual(["b"]);
    expect(deleteDiagramDocument([one, two], "a").map((entry) => entry.id)).toEqual(["b"]);
    expect(deleteDiagramDocument([one], "missing")).toEqual([one]);
  });

  it("normalizes persisted diagrams, dropping malformed and duplicate entries", () => {
    const normalized = normalizeDiagramDocuments([
      { id: "a", source: "flowchart TD", updatedAt: 3, createdAt: 1 },
      { id: "a", name: "duplicate" },
      { id: "", name: "no id" },
      { id: "b", kind: "unknown-kind", name: "B", createdAt: 2 },
      "garbage",
    ]);
    expect(normalized.map((entry) => entry.id)).toEqual(["a", "b"]);
    expect(normalized[0]?.kind).toBe("flowchart");
    expect(normalized[1]?.kind).toBe("flowchart");
    expect(normalized[1]?.source).toBe(templateForKind("flowchart").source);
    expect(normalizeDiagramDocuments("nope")).toEqual([]);
  });

  it("resolves the active diagram to the remembered one or the most recent", () => {
    const diagrams = [
      createDiagramDocument({ id: "new", now: 9 }),
      createDiagramDocument({ id: "old", now: 1 }),
    ];
    expect(resolveActiveDiagramId(diagrams, "old")).toBe("old");
    expect(resolveActiveDiagramId(diagrams, "gone")).toBe("new");
    expect(resolveActiveDiagramId([], "gone")).toBeNull();
  });
});
