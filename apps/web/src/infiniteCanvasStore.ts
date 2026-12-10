// FILE: infiniteCanvasStore.ts
// Purpose: Persists Infinite Canvas boards and exposes card, edge, viewport, and
//          selection actions for the active board.
// Layer: UI state store
// Exports: useInfiniteCanvasStore

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { getExecutionStorage } from "./lib/hosts/executionStorage";
import { randomUUID } from "./lib/utils";
import {
  addCanvasCard,
  addCanvasEdge,
  createCanvasCard,
  createCanvasDocument,
  deleteCanvasDocument,
  moveCanvasCard,
  normalizeCanvasDocuments,
  removeCanvasCard,
  removeCanvasEdge,
  renameCanvasDocument,
  resolveActiveCanvasId,
  setCanvasViewport,
  sortCanvasDocuments,
  updateCanvasCard,
  type CanvasCard,
  type CanvasCardKind,
  type CanvasDocument,
  type CanvasViewport,
} from "./infiniteCanvas.logic";

interface InfiniteCanvasStoreState {
  canvases: CanvasDocument[];
  activeCanvasId: string | null;
  createCanvas: () => string;
  renameCanvas: (id: string, name: string) => void;
  deleteCanvas: (id: string) => void;
  restoreCanvas: (canvas: CanvasDocument) => void;
  setActiveCanvas: (id: string | null) => void;
  addCard: (kind: CanvasCardKind, x: number, y: number) => string | null;
  moveCard: (id: string, x: number, y: number) => void;
  updateCard: (id: string, patch: Partial<Omit<CanvasCard, "id" | "kind">>) => void;
  removeCard: (id: string) => void;
  addEdge: (source: string, target: string) => void;
  removeEdge: (id: string) => void;
  setViewport: (viewport: CanvasViewport) => void;
}

const CANVAS_STORAGE_KEY = "fhra:infinite-canvas:v1";

export const useInfiniteCanvasStore = create<InfiniteCanvasStoreState>()(
  persist(
    (set, get) => {
      const updateActive = (
        updater: (canvas: CanvasDocument, now: number) => CanvasDocument,
      ): void => {
        const { activeCanvasId } = get();
        if (activeCanvasId === null) return;
        set((state) => {
          let changed = false;
          const now = Date.now();
          const canvases = state.canvases.map((canvas) => {
            if (canvas.id !== activeCanvasId) return canvas;
            const next = updater(canvas, now);
            if (next === canvas) return canvas;
            changed = true;
            return next;
          });
          return changed ? { canvases: sortCanvasDocuments(canvases) } : state;
        });
      };

      return {
        canvases: [],
        activeCanvasId: null,
        createCanvas: () => {
          const id = `canvas-${randomUUID()}`;
          set((state) => ({
            canvases: sortCanvasDocuments([
              createCanvasDocument({ id, now: Date.now() }),
              ...state.canvases,
            ]),
            activeCanvasId: id,
          }));
          return id;
        },
        renameCanvas: (id, name) => {
          set((state) => {
            const now = Date.now();
            let changed = false;
            const canvases = state.canvases.map((canvas) => {
              if (canvas.id !== id) return canvas;
              const next = renameCanvasDocument(canvas, name, now);
              if (next === canvas) return canvas;
              changed = true;
              return next;
            });
            return changed ? { canvases: sortCanvasDocuments(canvases) } : state;
          });
        },
        deleteCanvas: (id) => {
          set((state) => {
            const canvases = deleteCanvasDocument(state.canvases, id);
            if (canvases === state.canvases) return state;
            return {
              canvases,
              activeCanvasId:
                state.activeCanvasId === id
                  ? resolveActiveCanvasId(canvases, null)
                  : state.activeCanvasId,
            };
          });
        },
        restoreCanvas: (canvas) => {
          set((state) => {
            if (state.canvases.some((entry) => entry.id === canvas.id)) return state;
            return { canvases: sortCanvasDocuments([canvas, ...state.canvases]) };
          });
        },
        setActiveCanvas: (id) => {
          set((state) => (state.activeCanvasId === id ? state : { activeCanvasId: id }));
        },
        addCard: (kind, x, y) => {
          if (get().activeCanvasId === null) return null;
          const card = createCanvasCard({ id: `card-${randomUUID()}`, kind, x, y });
          updateActive((canvas, now) => addCanvasCard(canvas, card, now));
          return card.id;
        },
        moveCard: (id, x, y) => {
          updateActive((canvas, now) => moveCanvasCard(canvas, id, x, y, now));
        },
        updateCard: (id, patch) => {
          updateActive((canvas, now) => updateCanvasCard(canvas, id, patch, now));
        },
        removeCard: (id) => {
          updateActive((canvas, now) => removeCanvasCard(canvas, id, now));
        },
        addEdge: (source, target) => {
          updateActive((canvas, now) => addCanvasEdge(canvas, source, target, now));
        },
        removeEdge: (id) => {
          updateActive((canvas, now) => removeCanvasEdge(canvas, id, now));
        },
        setViewport: (viewport) => {
          set((state) => {
            if (state.activeCanvasId === null) return state;
            let changed = false;
            const canvases = state.canvases.map((canvas) => {
              if (canvas.id !== state.activeCanvasId) return canvas;
              const next = setCanvasViewport(canvas, viewport);
              if (next === canvas) return canvas;
              changed = true;
              return next;
            });
            return changed ? { canvases } : state;
          });
        },
      };
    },
    {
      name: CANVAS_STORAGE_KEY,
      storage: createJSONStorage(getExecutionStorage),
      partialize: (state) => ({
        canvases: state.canvases,
        activeCanvasId: state.activeCanvasId,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<Pick<InfiniteCanvasStoreState, "canvases" | "activeCanvasId">>
          | undefined;
        const canvases = normalizeCanvasDocuments(persisted?.canvases);
        return {
          ...currentState,
          canvases,
          activeCanvasId: resolveActiveCanvasId(
            canvases,
            typeof persisted?.activeCanvasId === "string" ? persisted.activeCanvasId : null,
          ),
        };
      },
    },
  ),
);
