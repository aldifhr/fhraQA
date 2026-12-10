// FILE: knowledgeGraph.logic.ts
// Purpose: Builds a linked-notes graph from note bodies: parses wiki links, resolves
//          them to notes, collects backlinks, and lays the graph out deterministically.
// Layer: Web app domain logic
// Exports: link parsing, graph types, buildKnowledgeGraph, backlinksFor, layoutGraph.

export interface GraphSourceNote {
  readonly id: string;
  readonly title: string;
  readonly body: string;
}

export interface ParsedWikiLink {
  /** Text between the brackets, before an optional `|` label. */
  readonly target: string;
  readonly label: string;
}

export interface KnowledgeNode {
  readonly id: string;
  readonly title: string;
  readonly degree: number;
}

export interface KnowledgeEdge {
  readonly source: string;
  readonly target: string;
}

export interface UnresolvedLink {
  readonly source: string;
  readonly target: string;
}

export interface KnowledgeGraph {
  readonly nodes: readonly KnowledgeNode[];
  readonly edges: readonly KnowledgeEdge[];
  readonly unresolved: readonly UnresolvedLink[];
  readonly backlinks: Readonly<Record<string, readonly string[]>>;
  readonly outgoing: Readonly<Record<string, readonly string[]>>;
}

export interface GraphPoint {
  x: number;
  y: number;
}

// `[[Target]]` or `[[Target|shown label]]`; the target may be a note title or id.
const WIKI_LINK = /\[\[([^[\]|]+)(?:\|([^[\]|]+))?\]\]/g;

export function extractWikiLinks(body: string): ParsedWikiLink[] {
  const links: ParsedWikiLink[] = [];
  for (const match of body.matchAll(WIKI_LINK)) {
    const target = match[1]?.trim() ?? "";
    if (target.length === 0) continue;
    const label = match[2]?.trim() ?? "";
    links.push({ target, label: label.length > 0 ? label : target });
  }
  return links;
}

function normalizeKey(value: string): string {
  return value.trim().toLowerCase();
}

function linksToRecord(map: Map<string, Set<string>>): Record<string, string[]> {
  return Object.fromEntries([...map].map(([id, set]) => [id, [...set].toSorted()]));
}

/** The graph of notes connected by wiki links; unknown targets stay as unresolved. */
export function buildKnowledgeGraph(notes: readonly GraphSourceNote[]): KnowledgeGraph {
  const byTitle = new Map<string, string>();
  const byId = new Map<string, string>();
  for (const note of notes) {
    byId.set(note.id, note.id);
    const title = normalizeKey(note.title);
    if (title.length > 0 && !byTitle.has(title)) byTitle.set(title, note.id);
  }

  const edgeKeys = new Set<string>();
  const edges: KnowledgeEdge[] = [];
  const unresolved: UnresolvedLink[] = [];
  const outgoingSets = new Map<string, Set<string>>();
  const backlinkSets = new Map<string, Set<string>>();

  for (const note of notes) {
    for (const link of extractWikiLinks(note.body)) {
      const key = normalizeKey(link.target);
      const targetId = byTitle.get(key) ?? byId.get(link.target.trim());
      if (targetId === undefined) {
        if (!unresolved.some((entry) => entry.source === note.id && entry.target === link.target)) {
          unresolved.push({ source: note.id, target: link.target });
        }
        continue;
      }
      if (targetId === note.id) continue;
      const edgeKey = `${note.id}->${targetId}`;
      if (edgeKeys.has(edgeKey)) continue;
      edgeKeys.add(edgeKey);
      edges.push({ source: note.id, target: targetId });
      const outgoing = outgoingSets.get(note.id) ?? new Set<string>();
      outgoing.add(targetId);
      outgoingSets.set(note.id, outgoing);
      const backlinks = backlinkSets.get(targetId) ?? new Set<string>();
      backlinks.add(note.id);
      backlinkSets.set(targetId, backlinks);
    }
  }

  const degree = new Map<string, number>();
  for (const edge of edges) {
    degree.set(edge.source, (degree.get(edge.source) ?? 0) + 1);
    degree.set(edge.target, (degree.get(edge.target) ?? 0) + 1);
  }

  return {
    nodes: notes
      .map((note) => ({ id: note.id, title: note.title, degree: degree.get(note.id) ?? 0 }))
      .toSorted(
        (left, right) => right.degree - left.degree || left.title.localeCompare(right.title),
      ),
    edges,
    unresolved,
    backlinks: linksToRecord(backlinkSets),
    outgoing: linksToRecord(outgoingSets),
  };
}

export function backlinksFor(graph: KnowledgeGraph, id: string): readonly string[] {
  return graph.backlinks[id] ?? [];
}

export function outgoingFor(graph: KnowledgeGraph, id: string): readonly string[] {
  return graph.outgoing[id] ?? [];
}

/**
 * Fruchterman-Reingold force layout with a fixed iteration count, so the same graph
 * always draws the same way. Returns positions in a width × height box.
 */
export function layoutGraph(
  nodes: readonly Pick<KnowledgeNode, "id">[],
  edges: readonly KnowledgeEdge[],
  options?: { readonly width?: number; readonly height?: number; readonly iterations?: number },
): Record<string, GraphPoint> {
  const width = options?.width ?? 900;
  const height = options?.height ?? 600;
  const iterations = options?.iterations ?? 300;
  const count = nodes.length;
  if (count === 0) return {};
  const centerX = width / 2;
  const centerY = height / 2;
  const area = width * height;
  const idealDistance = Math.sqrt(area / count);

  const indexById = new Map(nodes.map((node, index) => [node.id, index]));
  const points = nodes.map((_, index) => {
    const angle = (index / count) * Math.PI * 2;
    const radius = Math.min(width, height) * 0.35;
    return { x: centerX + Math.cos(angle) * radius, y: centerY + Math.sin(angle) * radius };
  });
  const links = edges
    .map((edge) => [indexById.get(edge.source), indexById.get(edge.target)] as const)
    .filter(
      (pair): pair is readonly [number, number] =>
        pair[0] !== undefined && pair[1] !== undefined && pair[0] !== pair[1],
    );

  let temperature = width / 10;
  const cooling = iterations > 0 ? temperature / iterations : 0;

  for (let step = 0; step < iterations; step += 1) {
    const dx = Array.from<number>({ length: count }).fill(0);
    const dy = Array.from<number>({ length: count }).fill(0);

    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        const left = points[i] as GraphPoint;
        const right = points[j] as GraphPoint;
        let deltaX = left.x - right.x;
        let deltaY = left.y - right.y;
        let distance = Math.hypot(deltaX, deltaY);
        if (distance < 0.01) {
          deltaX = (i - j) * 0.01;
          deltaY = 0.01;
          distance = Math.hypot(deltaX, deltaY);
        }
        const force = (idealDistance * idealDistance) / distance;
        const fx = (deltaX / distance) * force;
        const fy = (deltaY / distance) * force;
        dx[i] = (dx[i] ?? 0) + fx;
        dy[i] = (dy[i] ?? 0) + fy;
        dx[j] = (dx[j] ?? 0) - fx;
        dy[j] = (dy[j] ?? 0) - fy;
      }
    }

    for (const [source, target] of links) {
      const left = points[source] as GraphPoint;
      const right = points[target] as GraphPoint;
      const deltaX = left.x - right.x;
      const deltaY = left.y - right.y;
      const distance = Math.max(Math.hypot(deltaX, deltaY), 0.01);
      const force = (distance * distance) / idealDistance;
      const fx = (deltaX / distance) * force;
      const fy = (deltaY / distance) * force;
      dx[source] = (dx[source] ?? 0) - fx;
      dy[source] = (dy[source] ?? 0) - fy;
      dx[target] = (dx[target] ?? 0) + fx;
      dy[target] = (dy[target] ?? 0) + fy;
    }

    for (let i = 0; i < count; i += 1) {
      const point = points[i] as GraphPoint;
      // Weak gravity keeps disconnected notes from drifting off the frame.
      const gx = (centerX - point.x) * 0.02;
      const gy = (centerY - point.y) * 0.02;
      const moveX = (dx[i] ?? 0) + gx;
      const moveY = (dy[i] ?? 0) + gy;
      const length = Math.max(Math.hypot(moveX, moveY), 0.01);
      const stepSize = Math.min(length, temperature);
      point.x += (moveX / length) * stepSize;
      point.y += (moveY / length) * stepSize;
      point.x = Math.min(width - 40, Math.max(40, point.x));
      point.y = Math.min(height - 40, Math.max(40, point.y));
    }

    temperature = Math.max(temperature - cooling, 0.01);
  }

  const result: Record<string, GraphPoint> = {};
  nodes.forEach((node, index) => {
    result[node.id] = points[index] as GraphPoint;
  });
  return result;
}
