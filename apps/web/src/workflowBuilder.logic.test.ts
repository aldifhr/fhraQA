// FILE: workflowBuilder.logic.test.ts
// Purpose: Verifies workflow node/edge CRUD, cycle detection, validation, and normalization.
// Layer: Domain logic test

import { describe, expect, it } from "vitest";

import {
  addWorkflowEdge,
  addWorkflowNode,
  createWorkflowDocument,
  createWorkflowNode,
  findCycles,
  normalizeWorkflowDocuments,
  removeWorkflowNode,
  updateWorkflowNode,
  validateWorkflow,
} from "./workflowBuilder.logic";

function workflowWithNodes() {
  let workflow = createWorkflowDocument({ id: "w", now: 1 });
  workflow = addWorkflowNode(
    workflow,
    createWorkflowNode({ id: "trigger", kind: "trigger", x: 0, y: 0 }),
    1,
  );
  workflow = addWorkflowNode(
    workflow,
    createWorkflowNode({ id: "agent", kind: "agent", x: 200, y: 0 }),
    1,
  );
  return workflow;
}

describe("workflow builder logic", () => {
  it("creates nodes with kind defaults", () => {
    expect(createWorkflowNode({ id: "a", kind: "agent", x: 1.4, y: 2.6 })).toMatchObject({
      kind: "agent",
      x: 1,
      y: 3,
      title: "Agent",
      provider: "",
      model: "",
    });
  });

  it("adds, updates, and removes nodes with their edges", () => {
    let workflow = workflowWithNodes();
    workflow = addWorkflowEdge(workflow, "trigger", "agent", 2);
    workflow = updateWorkflowNode(workflow, "agent", { title: "Researcher", model: "m1" }, 3);
    expect(workflow.nodes[1]).toMatchObject({ title: "Researcher", model: "m1" });
    workflow = removeWorkflowNode(workflow, "agent", 4);
    expect(workflow.nodes.map((node) => node.id)).toEqual(["trigger"]);
    expect(workflow.edges).toEqual([]);
  });

  it("rejects self, missing, and duplicate edges", () => {
    const workflow = workflowWithNodes();
    expect(addWorkflowEdge(workflow, "trigger", "trigger", 2)).toBe(workflow);
    expect(addWorkflowEdge(workflow, "trigger", "missing", 2)).toBe(workflow);
    const connected = addWorkflowEdge(workflow, "trigger", "agent", 2);
    expect(connected.edges).toHaveLength(1);
    expect(addWorkflowEdge(connected, "trigger", "agent", 3)).toBe(connected);
  });

  it("finds cycles", () => {
    expect(
      findCycles(
        [{ id: "a" }, { id: "b" }, { id: "c" }],
        [
          { id: "1", source: "a", target: "b" },
          { id: "2", source: "b", target: "c" },
          { id: "3", source: "c", target: "a" },
        ],
      ),
    ).toEqual([["a", "b", "c", "a"]]);
    expect(findCycles([{ id: "a" }, { id: "b" }], [{ id: "1", source: "a", target: "b" }])).toEqual(
      [],
    );
  });

  it("validates structure", () => {
    expect(validateWorkflow(createWorkflowDocument({ id: "w", now: 1 }))).toEqual([
      { severity: "warning", messageKey: "workflowBuilder_issueEmpty", nodeId: null },
    ]);
    const noTrigger = createWorkflowDocument({ id: "w", now: 1 });
    const orphanIssues = validateWorkflow(
      addWorkflowNode(noTrigger, createWorkflowNode({ id: "a", kind: "agent", x: 0, y: 0 }), 1),
    );
    expect(orphanIssues.map((issue) => issue.messageKey)).toEqual([
      "workflowBuilder_issueNoTrigger",
      "workflowBuilder_issueAgentModel",
    ]);
    let cyclic = workflowWithNodes();
    cyclic = addWorkflowEdge(cyclic, "trigger", "agent", 2);
    cyclic = addWorkflowEdge(cyclic, "agent", "trigger", 2);
    expect(validateWorkflow(cyclic).map((issue) => issue.messageKey)).toContain(
      "workflowBuilder_issueCycle",
    );
  });

  it("normalizes persisted workflows", () => {
    const normalized = normalizeWorkflowDocuments([
      {
        id: "w",
        createdAt: 1,
        updatedAt: 2,
        nodes: [
          { id: "a", kind: "trigger", x: 1, y: 2 },
          { id: "a", kind: "agent" },
          { id: "bad", kind: "nope" },
        ],
        edges: [
          { source: "a", target: "b" },
          { source: "a", target: "a" },
        ],
      },
      { id: "w", name: "duplicate" },
      "garbage",
    ]);
    expect(normalized).toHaveLength(1);
    expect(normalized[0]?.nodes.map((node) => node.id)).toEqual(["a"]);
    expect(normalized[0]?.edges).toEqual([]);
    expect(normalizeWorkflowDocuments("nope")).toEqual([]);
  });
});
