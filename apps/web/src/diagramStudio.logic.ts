// FILE: diagramStudio.logic.ts
// Purpose: Pure model rules for Diagram Studio: Mermaid templates, diagram
//          documents, ordering, search, and safe normalization of persisted state.
// Layer: Web app domain logic
// Exports: DiagramKind, DIAGRAM_TEMPLATES, DiagramDocument, normalization and helpers.

export type DiagramKind = "flowchart" | "sequence" | "state" | "class" | "er" | "architecture";

export interface DiagramTemplate {
  readonly kind: DiagramKind;
  readonly label: string;
  readonly description: string;
  readonly source: string;
}

export const DIAGRAM_TEMPLATES: readonly DiagramTemplate[] = [
  {
    kind: "flowchart",
    label: "Flowchart",
    description: "Branches, decisions, and loops.",
    source: `flowchart TD
  A[User request] --> B{Needs an agent?}
  B -- Yes --> C[Dispatch to agent]
  B -- No --> D[Answer directly]
  C --> E[Review result]
  E --> D
  D --> F[Reply]`,
  },
  {
    kind: "sequence",
    label: "Sequence",
    description: "Ordered messages between participants.",
    source: `sequenceDiagram
  participant U as User
  participant W as Web app
  participant S as Server
  participant A as Agent
  U->>W: Send a message
  W->>S: POST /turn
  S->>A: Start the model turn
  A-->>S: Streamed tokens
  S-->>W: Stream events
  W-->>U: Render the reply`,
  },
  {
    kind: "state",
    label: "State",
    description: "States and the transitions between them.",
    source: `stateDiagram-v2
  [*] --> Idle
  Idle --> Running: start
  Running --> Waiting: needs approval
  Waiting --> Running: approved
  Running --> Done: finished
  Running --> Failed: error
  Failed --> Idle: retry
  Done --> [*]`,
  },
  {
    kind: "class",
    label: "Class",
    description: "Types, fields, and relationships.",
    source: `classDiagram
  class Thread {
    +string id
    +string title
    +run()
  }
  class Message {
    +string role
    +string text
  }
  class Agent {
    +string provider
    +string model
    +respond()
  }
  Thread "1" --> "*" Message
  Agent --> Thread : runs`,
  },
  {
    kind: "er",
    label: "ER",
    description: "Entities and their relations.",
    source: `erDiagram
  PROJECT ||--o{ THREAD : contains
  THREAD ||--o{ MESSAGE : has
  PROJECT {
    string id
    string name
  }
  THREAD {
    string id
    string title
  }
  MESSAGE {
    string id
    string role
  }`,
  },
  {
    kind: "architecture",
    label: "Architecture",
    description: "Services and how they connect.",
    source: `flowchart LR
  subgraph Client
    Web[Web app]
    Desktop[Desktop app]
  end
  subgraph Edge
    API[HTTP API]
    WS[WebSocket]
  end
  subgraph Core
    Orch[Orchestration]
    DB[(SQLite)]
  end
  Web --> API
  Desktop --> API
  Web --> WS
  WS --> Orch
  API --> Orch
  Orch --> DB`,
  },
];

export const DEFAULT_DIAGRAM_KIND: DiagramKind = "flowchart";

export function templateForKind(kind: DiagramKind): DiagramTemplate {
  return (
    DIAGRAM_TEMPLATES.find((template) => template.kind === kind) ??
    (DIAGRAM_TEMPLATES[0] as DiagramTemplate)
  );
}

export interface DiagramDocument {
  readonly id: string;
  readonly name: string;
  readonly kind: DiagramKind;
  readonly source: string;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export const DEFAULT_DIAGRAM_NAME = "Untitled diagram";
export const MAX_DIAGRAM_NAME_LENGTH = 80;

const DIAGRAM_KINDS: ReadonlySet<string> = new Set(DIAGRAM_TEMPLATES.map((entry) => entry.kind));

export function isDiagramKind(value: unknown): value is DiagramKind {
  return typeof value === "string" && DIAGRAM_KINDS.has(value);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTimestamp(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readName(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_DIAGRAM_NAME;
  const trimmed = value.trim().slice(0, MAX_DIAGRAM_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : DEFAULT_DIAGRAM_NAME;
}

export function createDiagramDocument(input: {
  readonly id: string;
  readonly now: number;
  readonly kind?: DiagramKind;
  readonly name?: string;
  readonly source?: string;
}): DiagramDocument {
  const kind = input.kind ?? DEFAULT_DIAGRAM_KIND;
  return {
    id: input.id,
    name: readName(input.name),
    kind,
    source: input.source ?? templateForKind(kind).source,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function updateDiagramDocument(
  diagrams: readonly DiagramDocument[],
  id: string,
  patch: { readonly name?: string; readonly kind?: DiagramKind; readonly source?: string },
  now: number,
): DiagramDocument[] {
  let changed = false;
  const next = diagrams.map((diagram) => {
    if (diagram.id !== id) return diagram;
    const name = patch.name === undefined ? diagram.name : readName(patch.name);
    const kind = patch.kind ?? diagram.kind;
    const source = patch.source ?? diagram.source;
    if (name === diagram.name && kind === diagram.kind && source === diagram.source) {
      return diagram;
    }
    changed = true;
    return { ...diagram, name, kind, source, updatedAt: now };
  });
  return changed ? next : [...diagrams];
}

export function deleteDiagramDocument(
  diagrams: readonly DiagramDocument[],
  id: string,
): DiagramDocument[] {
  const next = diagrams.filter((diagram) => diagram.id !== id);
  return next.length === diagrams.length ? [...diagrams] : next;
}

export function sortDiagramDocuments(diagrams: readonly DiagramDocument[]): DiagramDocument[] {
  return [...diagrams].toSorted(
    (left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id),
  );
}

export function filterDiagramDocuments(
  diagrams: readonly DiagramDocument[],
  query: string,
): DiagramDocument[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...diagrams];
  return diagrams.filter(
    (diagram) =>
      diagram.name.toLowerCase().includes(needle) || diagram.source.toLowerCase().includes(needle),
  );
}

export function normalizeDiagramDocuments(value: unknown): DiagramDocument[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const diagrams: DiagramDocument[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    const kind = isDiagramKind(entry.kind) ? entry.kind : DEFAULT_DIAGRAM_KIND;
    const createdAt = readTimestamp(entry.createdAt, 0);
    diagrams.push({
      id,
      name: readName(entry.name),
      kind,
      source: typeof entry.source === "string" ? entry.source : templateForKind(kind).source,
      createdAt,
      updatedAt: readTimestamp(entry.updatedAt, createdAt),
    });
  }
  return sortDiagramDocuments(diagrams);
}

export function resolveActiveDiagramId(
  diagrams: readonly DiagramDocument[],
  remembered: string | null,
): string | null {
  if (remembered !== null && diagrams.some((diagram) => diagram.id === remembered)) {
    return remembered;
  }
  return diagrams[0]?.id ?? null;
}
