// FILE: workflowBuilderStore.ts
// Purpose: Persists Workflow Builder documents and exposes node, edge, and selection
//          actions for the active workflow.
// Layer: UI state store
// Exports: useWorkflowBuilderStore

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";

import { getExecutionStorage } from "./lib/hosts/executionStorage";
import { randomUUID } from "./lib/utils";
import {
  addWorkflowEdge,
  addWorkflowNode,
  createWorkflowDocument,
  createWorkflowNode,
  deleteWorkflowDocument,
  moveWorkflowNode,
  normalizeWorkflowDocuments,
  removeWorkflowEdge,
  removeWorkflowNode,
  renameWorkflowDocument,
  resolveActiveWorkflowId,
  sortWorkflowDocuments,
  updateWorkflowNode,
  type WorkflowDocument,
  type WorkflowNode,
  type WorkflowNodeKind,
} from "./workflowBuilder.logic";

interface WorkflowBuilderStoreState {
  workflows: WorkflowDocument[];
  activeWorkflowId: string | null;
  createWorkflow: () => string;
  renameWorkflow: (id: string, name: string) => void;
  deleteWorkflow: (id: string) => void;
  restoreWorkflow: (workflow: WorkflowDocument) => void;
  setActiveWorkflow: (id: string | null) => void;
  addNode: (kind: WorkflowNodeKind, x: number, y: number) => string | null;
  moveNode: (id: string, x: number, y: number) => void;
  updateNode: (id: string, patch: Partial<Omit<WorkflowNode, "id" | "kind">>) => void;
  removeNode: (id: string) => void;
  addEdge: (source: string, target: string) => void;
  removeEdge: (id: string) => void;
}

const WORKFLOW_STORAGE_KEY = "fhra:workflow-builder:v1";

export const useWorkflowBuilderStore = create<WorkflowBuilderStoreState>()(
  persist(
    (set, get) => {
      const updateActive = (
        updater: (workflow: WorkflowDocument, now: number) => WorkflowDocument,
      ): void => {
        const { activeWorkflowId } = get();
        if (activeWorkflowId === null) return;
        set((state) => {
          let changed = false;
          const now = Date.now();
          const workflows = state.workflows.map((workflow) => {
            if (workflow.id !== activeWorkflowId) return workflow;
            const next = updater(workflow, now);
            if (next === workflow) return workflow;
            changed = true;
            return next;
          });
          return changed ? { workflows: sortWorkflowDocuments(workflows) } : state;
        });
      };

      return {
        workflows: [],
        activeWorkflowId: null,
        createWorkflow: () => {
          const id = `workflow-${randomUUID()}`;
          set((state) => ({
            workflows: sortWorkflowDocuments([
              createWorkflowDocument({ id, now: Date.now() }),
              ...state.workflows,
            ]),
            activeWorkflowId: id,
          }));
          return id;
        },
        renameWorkflow: (id, name) => {
          set((state) => {
            const now = Date.now();
            let changed = false;
            const workflows = state.workflows.map((workflow) => {
              if (workflow.id !== id) return workflow;
              const next = renameWorkflowDocument(workflow, name, now);
              if (next === workflow) return workflow;
              changed = true;
              return next;
            });
            return changed ? { workflows: sortWorkflowDocuments(workflows) } : state;
          });
        },
        deleteWorkflow: (id) => {
          set((state) => {
            const workflows = deleteWorkflowDocument(state.workflows, id);
            if (workflows === state.workflows) return state;
            return {
              workflows,
              activeWorkflowId:
                state.activeWorkflowId === id
                  ? resolveActiveWorkflowId(workflows, null)
                  : state.activeWorkflowId,
            };
          });
        },
        restoreWorkflow: (workflow) => {
          set((state) => {
            if (state.workflows.some((entry) => entry.id === workflow.id)) return state;
            return { workflows: sortWorkflowDocuments([workflow, ...state.workflows]) };
          });
        },
        setActiveWorkflow: (id) => {
          set((state) => (state.activeWorkflowId === id ? state : { activeWorkflowId: id }));
        },
        addNode: (kind, x, y) => {
          if (get().activeWorkflowId === null) return null;
          const node = createWorkflowNode({ id: `node-${randomUUID()}`, kind, x, y });
          updateActive((workflow, now) => addWorkflowNode(workflow, node, now));
          return node.id;
        },
        moveNode: (id, x, y) => {
          updateActive((workflow, now) => moveWorkflowNode(workflow, id, x, y, now));
        },
        updateNode: (id, patch) => {
          updateActive((workflow, now) => updateWorkflowNode(workflow, id, patch, now));
        },
        removeNode: (id) => {
          updateActive((workflow, now) => removeWorkflowNode(workflow, id, now));
        },
        addEdge: (source, target) => {
          updateActive((workflow, now) => addWorkflowEdge(workflow, source, target, now));
        },
        removeEdge: (id) => {
          updateActive((workflow, now) => removeWorkflowEdge(workflow, id, now));
        },
      };
    },
    {
      name: WORKFLOW_STORAGE_KEY,
      storage: createJSONStorage(getExecutionStorage),
      partialize: (state) => ({
        workflows: state.workflows,
        activeWorkflowId: state.activeWorkflowId,
      }),
      merge: (persistedState, currentState) => {
        const persisted = persistedState as
          | Partial<Pick<WorkflowBuilderStoreState, "workflows" | "activeWorkflowId">>
          | undefined;
        const workflows = normalizeWorkflowDocuments(persisted?.workflows);
        return {
          ...currentState,
          workflows,
          activeWorkflowId: resolveActiveWorkflowId(
            workflows,
            typeof persisted?.activeWorkflowId === "string" ? persisted.activeWorkflowId : null,
          ),
        };
      },
    },
  ),
);
