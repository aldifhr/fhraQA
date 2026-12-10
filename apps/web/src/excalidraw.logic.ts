// FILE: excalidraw.logic.ts
// Purpose: Pure model rules for locally stored Excalidraw drawings: creation, scene
//          snapshots, ordering, search, and safe normalization of persisted state.
// Layer: Web app domain logic
// Exports: DrawDocument, DrawScene, scene helpers, normalization, sorting and filtering.

export const DEFAULT_DRAWING_NAME = "Untitled drawing";
export const MAX_DRAWING_NAME_LENGTH = 80;

/** The slice of an Excalidraw scene worth persisting between sessions. */
export interface DrawScene {
  readonly elements: readonly unknown[];
  readonly appState: Readonly<Record<string, unknown>>;
  readonly files: Readonly<Record<string, unknown>>;
}

export interface DrawDocument {
  readonly id: string;
  readonly name: string;
  readonly elements: readonly unknown[];
  readonly appState: Readonly<Record<string, unknown>>;
  readonly files: Readonly<Record<string, unknown>>;
  readonly createdAt: number;
  readonly updatedAt: number;
}

export interface DrawDocumentDraft {
  readonly id: string;
  readonly now: number;
  readonly name?: string;
}

const EMPTY_SCENE: DrawScene = { elements: [], appState: {}, files: {} };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function readTimestamp(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : fallback;
}

function readName(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_DRAWING_NAME;
  const trimmed = value.trim().slice(0, MAX_DRAWING_NAME_LENGTH);
  return trimmed.length > 0 ? trimmed : DEFAULT_DRAWING_NAME;
}

/** A blank drawing, ready to open in the canvas. */
export function createDrawDocument(draft: DrawDocumentDraft): DrawDocument {
  return {
    id: draft.id,
    name: readName(draft.name),
    ...EMPTY_SCENE,
    createdAt: draft.now,
    updatedAt: draft.now,
  };
}

/** Keeps only the serializable scene fields, so a persisted drawing never carries UI state. */
export function toDrawScene(input: {
  readonly elements?: readonly unknown[];
  readonly appState?: Readonly<Record<string, unknown>>;
  readonly files?: Readonly<Record<string, unknown>>;
}): DrawScene {
  return {
    elements: Array.isArray(input.elements) ? [...input.elements] : [],
    appState: isRecord(input.appState) ? { ...input.appState } : {},
    files: isRecord(input.files) ? { ...input.files } : {},
  };
}

/** Applies an edited scene to one drawing, keeping the rest of the list untouched. */
export function applyDrawScene(
  drawings: readonly DrawDocument[],
  id: string,
  scene: DrawScene,
  now: number,
): DrawDocument[] {
  let changed = false;
  const next = drawings.map((drawing) => {
    if (drawing.id !== id) return drawing;
    changed = true;
    return {
      ...drawing,
      elements: [...scene.elements],
      appState: { ...scene.appState },
      files: { ...scene.files },
      updatedAt: now,
    };
  });
  return changed ? next : [...drawings];
}

export function renameDrawDocument(
  drawings: readonly DrawDocument[],
  id: string,
  name: string,
): DrawDocument[] {
  const nextName = readName(name);
  let changed = false;
  const next = drawings.map((drawing) => {
    if (drawing.id !== id || drawing.name === nextName) return drawing;
    changed = true;
    return { ...drawing, name: nextName };
  });
  return changed ? next : [...drawings];
}

export function deleteDrawDocument(drawings: readonly DrawDocument[], id: string): DrawDocument[] {
  const next = drawings.filter((drawing) => drawing.id !== id);
  return next.length === drawings.length ? [...drawings] : next;
}

/** Newest edit first, with the id breaking ties so the order is stable across reloads. */
export function sortDrawDocuments(drawings: readonly DrawDocument[]): DrawDocument[] {
  return [...drawings].toSorted(
    (left, right) => right.updatedAt - left.updatedAt || left.id.localeCompare(right.id),
  );
}

export function filterDrawDocuments(
  drawings: readonly DrawDocument[],
  query: string,
): DrawDocument[] {
  const needle = query.trim().toLowerCase();
  if (needle.length === 0) return [...drawings];
  return drawings.filter((drawing) => drawing.name.toLowerCase().includes(needle));
}

/** Rebuilds the persisted list, dropping malformed or duplicate entries. */
export function normalizeDrawDocuments(value: unknown): DrawDocument[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const drawings: DrawDocument[] = [];
  for (const entry of value) {
    if (!isRecord(entry)) continue;
    const id = typeof entry.id === "string" ? entry.id.trim() : "";
    if (id.length === 0 || seen.has(id)) continue;
    seen.add(id);
    const createdAt = readTimestamp(entry.createdAt, 0);
    drawings.push({
      id,
      name: readName(entry.name),
      elements: Array.isArray(entry.elements) ? entry.elements : [],
      appState: isRecord(entry.appState) ? entry.appState : {},
      files: isRecord(entry.files) ? entry.files : {},
      createdAt,
      updatedAt: readTimestamp(entry.updatedAt, createdAt),
    });
  }
  return sortDrawDocuments(drawings);
}

/** The drawing to open: the remembered one while it exists, else the most recent. */
export function resolveActiveDrawingId(
  drawings: readonly DrawDocument[],
  remembered: string | null,
): string | null {
  if (remembered !== null && drawings.some((drawing) => drawing.id === remembered)) {
    return remembered;
  }
  return drawings[0]?.id ?? null;
}
