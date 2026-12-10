// FILE: excalidrawStore.ts
// Purpose: Persists the local Excalidraw drawings and exposes their create, rename,
//          delete, scene-save, and selection actions.
// Layer: UI state store
// Exports: useExcalidrawStore

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { getExecutionStorage } from "./lib/hosts/executionStorage";
import { randomUUID } from "./lib/utils";
import {
  applyDrawScene,
  createDrawDocument,
  deleteDrawDocument,
  normalizeDrawDocuments,
  renameDrawDocument,
  resolveActiveDrawingId,
  sortDrawDocuments,
  type DrawDocument,
  type DrawScene,
} from "./excalidraw.logic";

interface ExcalidrawStoreState {
  drawings: DrawDocument[];
  activeDrawingId: string | null;
  createDrawing: () => string;
  renameDrawing: (id: string, name: string) => void;
  deleteDrawing: (id: string) => void;
  saveScene: (id: string, scene: DrawScene) => void;
  restoreDrawing: (drawing: DrawDocument) => void;
  setActiveDrawing: (id: string | null) => void;
}

const EXCALIDRAW_STORAGE_KEY = "fhra:excalidraw:v1";

export const useExcalidrawStore = create<ExcalidrawStoreState>()(
  persist(
    (set) => ({
      drawings: [],
      activeDrawingId: null,
      createDrawing: () => {
        const id = `draw-${randomUUID()}`;
        set((state) => {
          const drawings = sortDrawDocuments([
            createDrawDocument({ id, now: Date.now() }),
            ...state.drawings,
          ]);
          return { drawings, activeDrawingId: id };
        });
        return id;
      },
      renameDrawing: (id, name) => {
        set((state) => {
          const drawings = renameDrawDocument(state.drawings, id, name);
          return drawings === state.drawings ? state : { drawings };
        });
      },
      deleteDrawing: (id) => {
        set((state) => {
          const drawings = deleteDrawDocument(state.drawings, id);
          if (drawings === state.drawings) return state;
          return {
            drawings,
            activeDrawingId:
              state.activeDrawingId === id
                ? resolveActiveDrawingId(drawings, null)
                : state.activeDrawingId,
          };
        });
      },
      saveScene: (id, scene) => {
        set((state) => {
          const drawings = sortDrawDocuments(applyDrawScene(state.drawings, id, scene, Date.now()));
          return drawings === state.drawings ? state : { drawings };
        });
      },
      restoreDrawing: (drawing) => {
        set((state) => {
          if (state.drawings.some((entry) => entry.id === drawing.id)) return state;
          return { drawings: sortDrawDocuments([drawing, ...state.drawings]) };
        });
      },
      setActiveDrawing: (id) => {
        set((state) => (state.activeDrawingId === id ? state : { activeDrawingId: id }));
      },
    }),
    {
      name: EXCALIDRAW_STORAGE_KEY,
      storage: createJSONStorage(getExecutionStorage),
      partialize: (state) => ({
        drawings: state.drawings,
        activeDrawingId: state.activeDrawingId,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<Pick<ExcalidrawStoreState, "drawings" | "activeDrawingId">>
          | undefined;
        const drawings = normalizeDrawDocuments(persisted?.drawings);
        return {
          ...currentState,
          drawings,
          activeDrawingId: resolveActiveDrawingId(
            drawings,
            typeof persisted?.activeDrawingId === "string" ? persisted.activeDrawingId : null,
          ),
        };
      },
    },
  ),
);
