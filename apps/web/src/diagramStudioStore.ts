// FILE: diagramStudioStore.ts
// Purpose: Persists the local Diagram Studio diagrams and exposes their create,
//          edit, delete, and selection actions.
// Layer: UI state store
// Exports: useDiagramStudioStore

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { getExecutionStorage } from "./lib/hosts/executionStorage";
import { randomUUID } from "./lib/utils";
import {
  createDiagramDocument,
  deleteDiagramDocument,
  normalizeDiagramDocuments,
  resolveActiveDiagramId,
  sortDiagramDocuments,
  updateDiagramDocument,
  type DiagramDocument,
  type DiagramKind,
} from "./diagramStudio.logic";

interface DiagramStudioStoreState {
  diagrams: DiagramDocument[];
  activeDiagramId: string | null;
  createDiagram: (kind?: DiagramKind) => string;
  updateDiagram: (
    id: string,
    patch: { readonly name?: string; readonly kind?: DiagramKind; readonly source?: string },
  ) => void;
  deleteDiagram: (id: string) => void;
  restoreDiagram: (diagram: DiagramDocument) => void;
  setActiveDiagram: (id: string | null) => void;
}

const DIAGRAM_STUDIO_STORAGE_KEY = "fhra:diagram-studio:v1";

export const useDiagramStudioStore = create<DiagramStudioStoreState>()(
  persist(
    (set) => ({
      diagrams: [],
      activeDiagramId: null,
      createDiagram: (kind) => {
        const id = `diagram-${randomUUID()}`;
        set((state) => ({
          diagrams: sortDiagramDocuments([
            createDiagramDocument({ id, now: Date.now(), ...(kind ? { kind } : {}) }),
            ...state.diagrams,
          ]),
          activeDiagramId: id,
        }));
        return id;
      },
      updateDiagram: (id, patch) => {
        set((state) => {
          const diagrams = updateDiagramDocument(state.diagrams, id, patch, Date.now());
          return diagrams === state.diagrams ? state : { diagrams };
        });
      },
      deleteDiagram: (id) => {
        set((state) => {
          const diagrams = deleteDiagramDocument(state.diagrams, id);
          if (diagrams === state.diagrams) return state;
          return {
            diagrams,
            activeDiagramId:
              state.activeDiagramId === id
                ? resolveActiveDiagramId(diagrams, null)
                : state.activeDiagramId,
          };
        });
      },
      restoreDiagram: (diagram) => {
        set((state) => {
          if (state.diagrams.some((entry) => entry.id === diagram.id)) return state;
          return { diagrams: sortDiagramDocuments([diagram, ...state.diagrams]) };
        });
      },
      setActiveDiagram: (id) => {
        set((state) => (state.activeDiagramId === id ? state : { activeDiagramId: id }));
      },
    }),
    {
      name: DIAGRAM_STUDIO_STORAGE_KEY,
      storage: createJSONStorage(getExecutionStorage),
      partialize: (state) => ({
        diagrams: state.diagrams,
        activeDiagramId: state.activeDiagramId,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<Pick<DiagramStudioStoreState, "diagrams" | "activeDiagramId">>
          | undefined;
        const diagrams = normalizeDiagramDocuments(persisted?.diagrams);
        return {
          ...currentState,
          diagrams,
          activeDiagramId: resolveActiveDiagramId(
            diagrams,
            typeof persisted?.activeDiagramId === "string" ? persisted.activeDiagramId : null,
          ),
        };
      },
    },
  ),
);
