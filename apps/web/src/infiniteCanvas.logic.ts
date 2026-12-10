// FILE: infiniteCanvas.logic.ts
// Purpose: Pure model rules for Infinite Canvas boards: cards of several kinds,
//          connections between them, viewport state, and safe persisted-state normalization.
// Layer: Web app domain logic
// Exports: card/board types, defaults, CRUD helpers, normalization.

export const CARD_KINDS = ["text", "image", "document", "node", "agent"] as const;
export type CanvasCardKind = (typeof CARD_KINDS)[number];

export const MIN_ZOOM = 0.25;
export const MAX_ZOOM = 2.5;

export interface CanvasCard {
  readonly id: string;
  readonly kind: CanvasCardKind;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly title: string;
  /** Text content, markdown-ish body, image data URL, or agent output. */
  readonly text: string;
  /** Note the document card points at. */
  readonly noteId: string | null;
  /** Node accent color. */
  readonly accent: string;
}

export interface CanvasEdge {
  readonly id: string;
  readonly source: string;
  readonly target: string;
}

export interface CanvasViewport {
  readonly x: number;
  readonly y: number;
  readonly zoom: number;
}

export interface CanvasDocument {
  readonly id: string;
  readonly name: string;
  readonly cards: readonly CanvasCard[];
  readonly edges: readonly CanvasEdge[];
  readonly viewport: CanvasViewport;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export const DEFAULT_CANVAS_NAME = "Untitled canvas";
export const MAX_CANVAS_NAME_LENGTH = 80;
export const DEFAULT_VIEWPORT: CanvasViewport = { x: 0, y: 0, zoom: 1 };

const CARD_DEFAULTS: Record<
  CanvasCardKind,
  {
    readonly width: number;
    readonly height: number;
    readonly title: string;
    readonly accent: string;
  }
> = {
  text: { width: 260, height: 160, title: "Text", accent: "#2f8f83" },
  image: { width: 280, height: 200, title: "Image", accent: "#b06a3f" },
  document: { width: 280, height: 200, title: "Document", accent: "#4d7fd6" },
  node: { width: 160, height: 72, title: "Node", accent: "#8b5cf6" },
  agent: { width: 300, height: 220, title: "Agent output", accent: "#c25f8a" },
};

const CARD_KIND_SET: ReadonlySet<string> = new Set(CARD_KINDS);

export function isCanvasCardKind(value: unknown): value is CanvasCardKind {
  return typeof value === "string" && CARD_KIND_SET.has(value);
}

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

function readText(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

export function clampZoom(value: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, value));
}

export function createCanvasDocument(input: {
  readonly id: string;
  readonly now: number;
  readonly name?: string;
}): CanvasDocument {
  const name = input.name?.trim().slice(0, MAX_CANVAS_NAME_LENGTH);
  return {
    id: input.id,
    name: name && name.length > 0 ? name : DEFAULT_CANVAS_NAME,
    cards: [],
    edges: [],
    viewport: DEFAULT_VIEWPORT,
    createdAt: input.now,
    updatedAt: input.now,
  };
}

export function createCanvasCard(input: {
  readonly id: string;
  readonly kind: CanvasCardKind;
  readonly x: number;
  readonly y: number;
}): CanvasCard {
  const defaults = CARD_DEFAULTS[input.kind];
  return {
    id: input.id,
    kind: input.kind,
    x: input.x,
    y: input.y,
    width: defaults.width,
    height: defaults.height,
    title: defaults.title,
    text: "",
    noteId: null,
    accent: defaults.accent,
  };
}

export function addCanvasCard(
  canvas: CanvasDocument,
  card: CanvasCard,
  now: number,
): CanvasDocument {
  if (canvas.cards.some((entry) => entry.id === card.id)) return canvas;
  return { ...canvas, cards: [...canvas.cards, card], updatedAt: now };
}

export function moveCanvasCard(
  canvas: CanvasDocument,
  id: string,
  x: number,
  y: number,
  now: number,
): CanvasDocument {
  let changed = false;
  const cards = canvas.cards.map((card) => {
    if (card.id !== id) return card;
    const nextX = Math.round(x);
    const nextY = Math.round(y);
    if (card.x === nextX && card.y === nextY) return card;
    changed = true;
    return { ...card, x: nextX, y: nextY };
  });
  return changed ? { ...canvas, cards, updatedAt: now } : canvas;
}

export function updateCanvasCard(
  canvas: CanvasDocument,
  id: string,
  patch: Partial<Omit<CanvasCard, "id" | "kind">>,
  now: number,
): CanvasDocument {
  let changed = false;
  const cards = canvas.cards.map((card) => {
    if (card.id !== id) return card;
    const defined = (
      Object.entries(patch) as Array<
        [keyof Omit<CanvasCard, "id" | "kind">, CanvasCard[keyof CanvasCard]]
      >
    ).filter(([, value]) => value !== undefined);
    if (defined.every(([key, value]) => card[key] === value)) return card;
    changed = true;
    return { ...card, ...Object.fromEntries(defined) } as CanvasCard;
  });
  return changed ? { ...canvas, cards, updatedAt: now } : canvas;
}

export function removeCanvasCard(canvas: CanvasDocument, id: string, now: number): CanvasDocument {
  const cards = canvas.cards.filter((card) => card.id !== id);
  if (cards.length === canvas.cards.length) return canvas;
  return {
    ...canvas,
    cards,
    edges: canvas.edges.filter((edge) => edge.source !== id && edge.target !== id),
    updatedAt: now,
  };
}

export function addCanvasEdge(
  canvas: CanvasDocument,
  source: string,
  target: string,
  now: number,
): CanvasDocument {
  if (source === target) return canvas;
  const cardIds = new Set(canvas.cards.map((card) => card.id));
  if (!cardIds.has(source) || !cardIds.has(target)) return canvas;
  if (canvas.edges.some((edge) => edge.source === source && edge.target === target)) {
    return canvas;
  }
  const edge: CanvasEdge = { id: `edge-${source}-${target}`, source, target };
  return { ...canvas, edges: [...canvas.edges, edge], updatedAt: now };
}

export function removeCanvasEdge(canvas: CanvasDocument, id: string, now: number): CanvasDocument {
  const edges = canvas.edges.filter((edge) => edge.id !== id);
  return edges.length === canvas.edges.length ? canvas : { ...canvas, edges, updatedAt: now };
}

export function setCanvasViewport(
  canvas: CanvasDocument,
  viewport: CanvasViewport,
): CanvasDocument {
  const next: CanvasViewport = {
    x: Math.round(viewport.x),
    y: Math.round(viewport.y),
    zoom: clampZoom(viewport.zoom),
  };
  if (
    canvas.viewport.x === next.x &&
    canvas.viewport.y === next.y &&
    canvas.viewport.zoom === next.zoom
  ) {
    return canvas;
  }
  return { ...canvas, viewport: next };
}

export function renameCanvasDocument(
  canvas: CanvasDocument,
  name: string,
  now: number,
): CanvasDocument {
  const nextName = name.trim().slice(0, MAX_CANVAS_NAME_LENGTH);
  const resolved = nextName.length > 0 ? nextName : DEFAULT_CANVAS_NAME;
  return canvas.name === resolved ? canvas : { ...canvas, name: resolved, updatedAt: now };
}

export function deleteCanvasDocument(
  canvases: readonly CanvasDocument[],
  id: string,
): CanvasDocument[] {
  const next = canvases.filter((canvas) => canvas.id !== id);
  return next.length === canvases.length ? [...canvases] : next;
}

export function sortCanvasDocuments(canvases: readonly CanvasDocument[]): CanvasDocument[] {
  return [...canvases].toSorted(
    (left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id),
  );
}

export function filterCanvasDocuments(
  canvases: readonly CanvasDocument[],
  query: string,
): CanvasDocument[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...canvases];
  return canvases.filter(
    (canvas) =>
      canvas.name.toLowerCase().includes(needle) ||
      canvas.cards.some((card) => card.title.toLowerCase().includes(needle)),
  );
}

function normalizeCard(value: unknown): CanvasCard | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  if (id.length === 0 || !isCanvasCardKind(value.kind)) return null;
  const defaults = CARD_DEFAULTS[value.kind];
  return {
    id,
    kind: value.kind,
    x: readFinite(value.x, 0),
    y: readFinite(value.y, 0),
    width: Math.max(80, readFinite(value.width, defaults.width)),
    height: Math.max(48, readFinite(value.height, defaults.height)),
    title: readText(value.title, defaults.title),
    text: readText(value.text),
    noteId: typeof value.noteId === "string" ? value.noteId : null,
    accent: readText(value.accent, defaults.accent),
  };
}

function normalizeViewport(value: unknown): CanvasViewport {
  if (!isRecord(value)) return DEFAULT_VIEWPORT;
  return {
    x: readFinite(value.x, 0),
    y: readFinite(value.y, 0),
    zoom: clampZoom(readFinite(value.zoom, 1)),
  };
}

function normalizeCanvas(value: unknown): CanvasDocument | null {
  if (!isRecord(value)) return null;
  const id = typeof value.id === "string" ? value.id.trim() : "";
  if (id.length === 0) return null;
  const cardIds = new Set<string>();
  const cards: CanvasCard[] = [];
  for (const entry of Array.isArray(value.cards) ? value.cards : []) {
    const card = normalizeCard(entry);
    if (card === null || cardIds.has(card.id)) continue;
    cardIds.add(card.id);
    cards.push(card);
  }
  const edgeKeys = new Set<string>();
  const edges: CanvasEdge[] = [];
  for (const entry of Array.isArray(value.edges) ? value.edges : []) {
    if (!isRecord(entry)) continue;
    const source = typeof entry.source === "string" ? entry.source : "";
    const target = typeof entry.target === "string" ? entry.target : "";
    const key = `${source}->${target}`;
    if (source === target || !cardIds.has(source) || !cardIds.has(target) || edgeKeys.has(key)) {
      continue;
    }
    edgeKeys.add(key);
    edges.push({ id: `edge-${source}-${target}`, source, target });
  }
  const createdAt = readTimestamp(value.createdAt, 0);
  const name = readText(value.name, DEFAULT_CANVAS_NAME).trim();
  return {
    id,
    name: name.length > 0 ? name.slice(0, MAX_CANVAS_NAME_LENGTH) : DEFAULT_CANVAS_NAME,
    cards,
    edges,
    viewport: normalizeViewport(value.viewport),
    createdAt,
    updatedAt: readTimestamp(value.updatedAt, createdAt),
  };
}

export function normalizeCanvasDocuments(value: unknown): CanvasDocument[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const canvases: CanvasDocument[] = [];
  for (const entry of value) {
    const canvas = normalizeCanvas(entry);
    if (canvas === null || seen.has(canvas.id)) continue;
    seen.add(canvas.id);
    canvases.push(canvas);
  }
  return sortCanvasDocuments(canvases);
}

export function resolveActiveCanvasId(
  canvases: readonly CanvasDocument[],
  remembered: string | null,
): string | null {
  if (remembered !== null && canvases.some((canvas) => canvas.id === remembered)) {
    return remembered;
  }
  return canvases[0]?.id ?? null;
}
