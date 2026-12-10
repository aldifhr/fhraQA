// FILE: knowledgeGraph.logic.test.ts
// Purpose: Verifies wiki-link parsing, graph building, backlinks, and layout determinism.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  backlinksFor,
  buildKnowledgeGraph,
  extractWikiLinks,
  layoutGraph,
  outgoingFor,
} from "./knowledgeGraph.logic";

const notes = [
  { id: "n1", title: "Alpha", body: "Links to [[Beta]] and [[Beta|the second]] and [[Missing]]." },
  { id: "n2", title: "Beta", body: "Back to [[alpha]] and itself [[Beta]]." },
  { id: "n3", title: "Gamma", body: "Points at [[n1]] by id." },
];

describe("knowledge graph logic", () => {
  it("parses wiki links with optional labels", () => {
    expect(extractWikiLinks("[[Beta]] [[Beta|the second]] [[ ]] [[A|B|C]]")).toEqual([
      { target: "Beta", label: "Beta" },
      { target: "Beta", label: "the second" },
    ]);
  });

  it("resolves links by title or id, dedupes edges, and records backlinks", () => {
    const graph = buildKnowledgeGraph(notes);
    expect(graph.edges).toEqual([
      { source: "n1", target: "n2" },
      { source: "n2", target: "n1" },
      { source: "n3", target: "n1" },
    ]);
    expect(backlinksFor(graph, "n1")).toEqual(["n2", "n3"]);
    expect(outgoingFor(graph, "n1")).toEqual(["n2"]);
    expect(graph.unresolved).toEqual([{ source: "n1", target: "Missing" }]);
    expect(graph.nodes.find((node) => node.id === "n1")?.degree).toBe(3);
  });

  it("lays the same graph out deterministically inside the frame", () => {
    const graph = buildKnowledgeGraph(notes);
    const first = layoutGraph(graph.nodes, graph.edges, { width: 400, height: 300 });
    const second = layoutGraph(graph.nodes, graph.edges, { width: 400, height: 300 });
    expect(first).toEqual(second);
    for (const point of Object.values(first)) {
      expect(point.x).toBeGreaterThanOrEqual(0);
      expect(point.x).toBeLessThanOrEqual(400);
      expect(point.y).toBeGreaterThanOrEqual(0);
      expect(point.y).toBeLessThanOrEqual(300);
    }
    expect(layoutGraph([], [])).toEqual({});
  });
});
