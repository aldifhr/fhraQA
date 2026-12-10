// FILE: workflowBuilder.logic.ts
// Purpose: Pure model rules for Workflow Builder: nodes, edges, graph validation,
//          ordering, search, and safe normalization of persisted workflows.
// Layer: Web app domain logic
// Exports: workflow types, node defaults, CRUD helpers, validateWorkflow, normalization.

export const WORKFLOW_NODE_KINDS = ["trigger", "agent", "tool", "condition", "output"] as const;
export type WorkflowNodeKind = (typeof WORKFLOW_NODE_KINDS)[number];

export interface WorkflowNode {
  readonly id: string;
  readonly kind: WorkflowNodeKind;
  readonly x: number;
  readonly y: number;
  readonly title: string;
  readonly provider: string;
  readonly model: string;
  /** Prompt, tool name, condition expression, or output format. */
  readonly text: string;
}

export interface WorkflowEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
}

export interface WorkflowDocument {
  readonly id: string;
  readonly name: string;
  readonly nodes: readonly WorkflowNode[];
  readonly edges: readonly WorkflowEdge[];
  readonly createdAt: number;
  readonly updatedAt: number;
}

export const NODE_WIDTH = 220;
export const NODE_HEIGHT = 116;
export const DEFAULT_WORKFLOW_NAME = "Untitled workflow";
export const MAX_WORKFLOW_NAME_LENGTH = 80;

const NODE_KIND_SET: ReadonlySet<string> = new Set(WORKFLOW_NODE_KINDS);

export function isWorkflowNodeKind(value: unknown): value is WorkflowNodeKind {
  return typeof value === "string" && NODE_KIND_SET.has(value);
}

const NODE_DEFAULTS: Record<WorkflowNodeKind, { readonly title: string; readonly text: string }> = {
  trigger: { title: "Trigger", text: "New message" },
  agent: { title: "Agent", text: "Describe the task for this agent." },
  tool: { title: "Tool", text: "tool-name" },
  condition: { title: "Condition", text: "result.ok === true" },
  output: { title: "Output", text: "Markdown" },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readFinite(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

function readTimestamp(value: unknown, fallback: number): number {
  const timestamp = readFinite(value, fallback);
  return timestamp >= 0 ? timestamp : fallback;
}

function readString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function createWorkflowDocument(input: {
  readonly id: string;
  readonly now: number;
  readonly name?: string;
}): WorkflowDocument {
  const name = input.name?.trim().slice(0, MAX_WORKFLOW_NAME_LENGTH);
  return {
    id: input.id,
    name: name && name.length > 0 ? name : DEFAULT_WORKFLOW_NAME,
    nodes: [],
    edges: [],
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function createWorkflowNode(input: {
  readonly id: string;
  readonly kind: WorkflowNodeKind;
  readonly x: number;
  readonly y: number;
}): WorkflowNode {
  const defaults = NODE_DEFAULTS[input.kind];
  return {
    id: input.id,
    kind: input.kind,
    x: Math.round(input.x),
    y: Math.round(input.y),
    title: defaults.title,
    provider: "",
    model: "",
    text: defaults.text,
  };
}

export function addWorkflowNode(
  workflow: WorkflowDocument,
  node: WorkflowNode,
  now: number,
): WorkflowDocument {
  if (workflow.nodes.some((entry) => entry.id === node.id)) return workflow;
  return { ...workflow, nodes: [...workflow.nodes, node], updatedAt: now };
}

export function moveWorkflowNode(
  workflow: WorkflowDocument,
  id: string,
  x: number,
  y: number,
  now: number,
): WorkflowDocument {
  let changed = false;
  const nodes = workflow.nodes.map((node) => {
    if (node.id !== id) return node;
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    if (node.x === nextX && node.y === nextY) return node;
    changed = true;
    return { ...node, x: nextX, y: nextY };
  });
  return changed ? { ...workflow, nodes, updatedAt: now } : workflow;
}

export function updateWorkflowNode(
  workflow: WorkflowDocument,
  id: string,
  patch: Partial<Omit<WorkflowNode, "id" | "kind">>,
  now: number,
): WorkflowDocument {
  let changed = false;
  const nodes = workflow.nodes.map((node) => {
    if (node.id !== id) return node;
    const defined = (
      Object.entries(patch) as Array<
        [keyof Omit<WorkflowNode, "id" | "kind">, WorkflowNode[keyof WorkflowNode]]
      >
    ).filter(([, value]) => value !== undefined);
    if (defined.every(([key, value]) => node[key] === value)) return node;
    changed = true;
    return { ...node, ...Object.fromEntries(defined) } as WorkflowNode;
  });
  return changed ? { ...workflow, nodes, updatedAt: now } : workflow;
}

export function removeWorkflowNode(
  workflow: WorkflowDocument,
  id: string,
  now: number,
): WorkflowDocument {
  const nodes = workflow.nodes.filter((node) => node.id !== id);
  if (nodes.length === workflow.nodes.length) return workflow;
  return {
    ...workflow,
    nodes,
    edges: workflow.edges.filter((edge) => edge.source !== id && edge.target !== id),
    updatedAt: now,
  };
}

export function addWorkflowEdge(
  workflow: WorkflowDocument,
  source: string,
  target: string,
  now: number,
): WorkflowDocument {
  if (source === target) return workflow;
  const ids = new Set(workflow.nodes.map((node) => node.id));
  if (!ids.has(source) || !ids.has(target)) return workflow;
  if (workflow.edges.some((edge) => edge.source === source && edge.target === target)) {
    return workflow;
  }
  const edge: WorkflowEdge = { id: `edge-${source}-${target}`, source, target };
  return { ...workflow, edges: [...workflow.edges, edge], updatedAt: now };
}

export function removeWorkflowEdge(
  workflow: WorkflowDocument,
  id: string,
  now: number,
): WorkflowDocument {
  const edges = workflow.edges.filter((edge) => edge.id !== id);
  return edges.length === workflow.edges.length ? workflow : { ...workflow, edges, updatedAt: now };
}

export function renameWorkflowDocument(
  workflow: WorkflowDocument,
  name: string,
  now: number,
): WorkflowDocument {
  const trimmed = name.trim().slice(0, MAX_WORKFLOW_NAME_LENGTH);
  const resolved = trimmed.length > 0 ? trimmed : DEFAULT_WORKFLOW_NAME;
  return workflow.name === resolved ? workflow : { ...workflow, name: resolved, updatedAt: now };
}

export function deleteWorkflowDocument(
  workflows: readonly WorkflowDocument[],
  id: string,
): WorkflowDocument[] {
  const next = workflows.filter((workflow) => workflow.id !== id);
  return next.length === workflows.length ? [...workflows] : next;
}

export function sortWorkflowDocuments(workflows: readonly WorkflowDocument[]): WorkflowDocument[] {
  return [...workflows].toSorted(
    (left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id),
  );
}

export function filterWorkflowDocuments(
  workflows: readonly WorkflowDocument[],
  query: string,
): WorkflowDocument[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...workflows];
  return workflows.filter(
    (workflow) =>
      workflow.name.toLowerCase().includes(needle) ||
      workflow.nodes.some((node) => node.title.toLowerCase().includes(needle)),
  );
}

/** Ids on a cycle, found by a depth-first walk over the directed edges. */
export function findCycles(
  nodes: readonly Pick<WorkflowNode, "id">[],
  edges: readonly WorkflowEdge[],
): string[][] {
  const adjacency = new Map<string, string[]>();
  for (const node of nodes) adjacency.set(node.id, []);
  for (const edge of edges) adjacency.get(edge.source)?.push(edge.target);

  const state = new Map<string, "visiting" | "done">();
  const stack: string[] = [];
  const cycles: string[][] = [];
  const seenCycles = new Set<string>();

  const visit = (id: string) => {
    if (state.get(id) === "done") return;
    if (state.get(id) === "visiting") {
      const start = stack.indexOf(id);
      const cycle = [...stack.slice(start), id];
      const key = [...new Set(cycle)].toSorted().join(",");
      if (!seenCycles.has(key)) {
        seenCycles.add(key);
        cycles.push(cycle);
      }
      return;
    }
    state.set(id, "visiting");
    stack.push(id);
    for (const next of adjacency.get(id) ?? []) visit(next);
    stack.pop();
    state.set(id, "done");
  };

  for (const node of nodes) visit(node.id);
  return cycles;
}

export interface WorkflowIssue {
  readonly severity: "error" | "warning";
  readonly messageKey: string;
  readonly nodeId: string | null;
  /** Extra identity for issues that can repeat (a cycle's path). */
  readonly detail?: string;
}

/** Structural problems worth showing before a workflow could ever run. */
export function validateWorkflow(workflow: WorkflowDocument): WorkflowIssue[] {
  const issues: WorkflowIssue[] = [];
  const triggers = workflow.nodes.filter((node) => node.kind === "trigger");
  if (workflow.nodes.length === 0) {
    issues.push({ severity: "warning", messageKey: "workflowBuilder_issueEmpty", nodeId: null });
    return issues;
  }
  if (triggers.length === 0) {
    issues.push({ severity: "error", messageKey: "workflowBuilder_issueNoTrigger", nodeId: null });
  }
  if (triggers.length > 1) {
    issues.push({
      severity: "warning",
      messageKey: "workflowBuilder_issueManyTriggers",
      nodeId: null,
    });
  }
  const connected = new Set<string>();
  for (const edge of workflow.edges) {
    connected.add(edge.source);
    connected.add(edge.target);
  }
  for (const node of workflow.nodes) {
    if (!connected.has(node.id) && workflow.nodes.length > 1) {
      issues.push({
        severity: "warning",
        messageKey: "workflowBuilder_issueOrphan",
        nodeId: node.id,
      });
    }
    if (node.kind === "agent" && node.model.trim().length === 0) {
      issues.push({
        severity: "warning",
        messageKey: "workflowBuilder_issueAgentModel",
        nodeId: node.id,
      });
    }
  }
  for (const cycle of findCycles(workflow.nodes, workflow.edges)) {
    issues.push({
      severity: "error",
      messageKey: "workflowBuilder_issueCycle",
      nodeId: cycle[0] ?? null,
      detail: cycle.join(" > "),
    });
  }
  return issues;
}

export function normalizeWorkflowDocuments(value: unknown): WorkflowDocument[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const workflows: WorkflowDocument[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);

    const nodeIds = new Set<string>();
    const nodes: WorkflowNode[] = [];
    for (const rawNode of Array.isArray(entry.nodes) ? entry.nodes : []) {
      if (!isRecord(rawNode)) continue;
      const nodeId = typeof rawNode.id === "string" ? rawNode.id.trim() : "";
      if (nodeId.length === 0 || nodeIds.has(nodeId) || !isWorkflowNodeKind(rawNode.kind)) {
        continue;
      }
      nodeIds.add(nodeId);
      const defaults = NODE_DEFAULTS[rawNode.kind];
      nodes.push({
        id: nodeId,
        kind: rawNode.kind,
        x: readFinite(rawNode.x, 0),
        y: readFinite(rawNode.y, 0),
        title: readString(rawNode.title, defaults.title),
        provider: readString(rawNode.provider),
        model: readString(rawNode.model),
        text: readString(rawNode.text, defaults.text),
      });
    }

    const edgeKeys = new Set<string>();
    const edges: WorkflowEdge[] = [];
    for (const rawEdge of Array.isArray(entry.edges) ? entry.edges : []) {
      if (!isRecord(rawEdge)) continue;
      const source = typeof rawEdge.source === "string" ? rawEdge.source : "";
      const target = typeof rawEdge.target === "string" ? rawEdge.target : "";
      const key = `${source}->${target}`;
      if (source === target || !nodeIds.has(source) || !nodeIds.has(target) || edgeKeys.has(key)) {
        continue;
      }
      edgeKeys.add(key);
      edges.push({ id: `edge-${source}-${target}`, source, target });
    }

    const createdAt = readTimestamp(entry.createdAt, 0);
    const name = readString(entry.name, DEFAULT_WORKFLOW_NAME).trim();
    workflows.push({
      id,
      name: name.length > 0 ? name.slice(0, MAX_WORKFLOW_NAME_LENGTH) : DEFAULT_WORKFLOW_NAME,
      nodes,
      edges,
      createdAt,
      updatedAt: readTimestamp(entry.updatedAt, createdAt),
    });
  }
  return sortWorkflowDocuments(workflows);
}

export function resolveActiveWorkflowId(
  workflows: readonly WorkflowDocument[],
  remembered: string | null,
): string | null {
  if (remembered !== null && workflows.some((workflow) => workflow.id === remembered)) {
    return remembered;
  }
  return workflows[0]?.id ?? null;
}
