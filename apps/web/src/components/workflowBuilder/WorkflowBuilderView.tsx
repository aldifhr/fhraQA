// FILE: WorkflowBuilderView.tsx
// Purpose: The `/workflow-builder` route: a draggable node graph of triggers, agents,
//          tools, conditions, and outputs, with an inspector and structural validation.
// Layer: Workflow Builder UI route surface
// Exports: WorkflowBuilderView

import {
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";

import { useTranslation } from "~/i18n";
import { CentralIcon } from "~/lib/central-icons";
import { AddPlusIcon, DownloadIcon, TrashCanIcon } from "~/lib/icons";
import { showUndoToast } from "~/lib/threadUndoToast";
import { cn } from "~/lib/utils";
import {
  filterWorkflowDocuments,
  NODE_HEIGHT,
  NODE_WIDTH,
  validateWorkflow,
  WORKFLOW_NODE_KINDS,
  type WorkflowDocument,
  type WorkflowNodeKind,
} from "~/workflowBuilder.logic";
import { useWorkflowBuilderStore } from "~/workflowBuilderStore";
import { LibrarySurface } from "../LibrarySurface";
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogPopup,
  AlertDialogTitle,
} from "../ui/alert-dialog";
import { Button } from "../ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../ui/empty";
import { SearchInput } from "../ui/search-input";

const NODE_META: Record<
  WorkflowNodeKind,
  { readonly icon: string; readonly labelKey: string; readonly accent: string }
> = {
  trigger: { icon: "bolt", labelKey: "workflowBuilder_kindTrigger", accent: "#d99a2b" },
  agent: { icon: "robot-3", labelKey: "workflowBuilder_kindAgent", accent: "#8b5cf6" },
  tool: { icon: "hammer", labelKey: "workflowBuilder_kindTool", accent: "#2f8f83" },
  condition: {
    icon: "circle-questionmark",
    labelKey: "workflowBuilder_kindCondition",
    accent: "#c25f8a",
  },
  output: { icon: "arrow-right-square", labelKey: "workflowBuilder_kindOutput", accent: "#4d7fd6" },
};

type DragState = {
  readonly id: string;
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
};

type PanState = {
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
};

function nodeTextLabelKey(kind: WorkflowNodeKind): string {
  if (kind === "agent") return "workflowBuilder_prompt";
  if (kind === "tool") return "workflowBuilder_toolName";
  if (kind === "condition") return "workflowBuilder_condition";
  if (kind === "output") return "workflowBuilder_outputFormat";
  return "workflowBuilder_triggerEvent";
}

export function WorkflowBuilderView() {
  const { t, formatLocale } = useTranslation();
  const workflows = useWorkflowBuilderStore((state) => state.workflows);
  const activeWorkflowId = useWorkflowBuilderStore((state) => state.activeWorkflowId);
  const createWorkflow = useWorkflowBuilderStore((state) => state.createWorkflow);
  const renameWorkflow = useWorkflowBuilderStore((state) => state.renameWorkflow);
  const deleteWorkflow = useWorkflowBuilderStore((state) => state.deleteWorkflow);
  const restoreWorkflow = useWorkflowBuilderStore((state) => state.restoreWorkflow);
  const setActiveWorkflow = useWorkflowBuilderStore((state) => state.setActiveWorkflow);
  const addNode = useWorkflowBuilderStore((state) => state.addNode);
  const moveNode = useWorkflowBuilderStore((state) => state.moveNode);
  const updateNode = useWorkflowBuilderStore((state) => state.updateNode);
  const removeNode = useWorkflowBuilderStore((state) => state.removeNode);
  const addEdge = useWorkflowBuilderStore((state) => state.addEdge);
  const removeEdge = useWorkflowBuilderStore((state) => state.removeEdge);

  const [query, setQuery] = useState("");
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<WorkflowDocument | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dragDelta, setDragDelta] = useState({ dx: 0, dy: 0 });
  const [pan, setPan] = useState<PanState | null>(null);
  const [panOffset, setPanOffset] = useState({ x: 0, y: 0 });

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const dragDeltaRef = useRef(dragDelta);
  dragDeltaRef.current = dragDelta;

  const filtered = useMemo(() => filterWorkflowDocuments(workflows, query), [workflows, query]);
  const activeWorkflow = workflows.find((workflow) => workflow.id === activeWorkflowId) ?? null;
  const nodes = activeWorkflow?.nodes ?? [];
  const edges = activeWorkflow?.edges ?? [];
  const selectedNode = nodes.find((node) => node.id === selectedNodeId) ?? null;
  const issues = useMemo(
    () => (activeWorkflow ? validateWorkflow(activeWorkflow) : []),
    [activeWorkflow],
  );

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.button !== 0) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setSelectedNodeId(null);
    setConnectFrom(null);
    setPan({
      startX: event.clientX,
      startY: event.clientY,
      originX: panOffset.x,
      originY: panOffset.y,
    });
  };

  const onSurfacePointerMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    if (drag) {
      setDragDelta({
        dx: event.clientX - drag.startX,
        dy: event.clientY - drag.startY,
      });
    } else if (pan) {
      setPanOffset({
        x: pan.originX + (event.clientX - pan.startX),
        y: pan.originY + (event.clientY - pan.startY),
      });
    }
  };

  const onSurfacePointerUp = () => {
    if (drag) {
      const delta = dragDeltaRef.current;
      moveNode(drag.id, drag.originX + delta.dx, drag.originY + delta.dy);
    }
    setDrag(null);
    setDragDelta({ dx: 0, dy: 0 });
    setPan(null);
  };

  const addNodeAtCenter = (kind: WorkflowNodeKind) => {
    const rect = surfaceRef.current?.getBoundingClientRect();
    const x = (rect ? rect.width / 2 : 400) - panOffset.x - NODE_WIDTH / 2;
    const y = (rect ? rect.height / 2 : 300) - panOffset.y - NODE_HEIGHT / 2;
    const id = addNode(kind, x, y);
    if (id) setSelectedNodeId(id);
  };

  const exportWorkflow = () => {
    if (!activeWorkflow) return;
    const payload = JSON.stringify(
      {
        name: activeWorkflow.name,
        nodes: activeWorkflow.nodes,
        edges: activeWorkflow.edges,
      },
      null,
      2,
    );
    const blob = new Blob([payload], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${activeWorkflow.name.replaceAll(/[^\w.-]+/g, "-") || "workflow"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <LibrarySurface path="/workflow-builder">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-[color:var(--color-border)] sm:w-72">
          <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-3">
            <div className="min-w-0">
              <h1 className="truncate text-ui-lg font-semibold text-foreground">
                {t("workspace:workflowBuilder_title")}
              </h1>
              <p className="text-ui-xs text-muted-foreground">
                {t("workspace:workflowBuilder_count", { value0: workflows.length })}
              </p>
            </div>
            <Button
              variant="subtle"
              size="icon-sm"
              shape="capsule"
              aria-label={t("workspace:workflowBuilder_new")}
              onClick={() => createWorkflow()}
            >
              <AddPlusIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="px-3 pb-3">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t("workspace:workflowBuilder_searchPlaceholder")}
              aria-label={t("workspace:workflowBuilder_searchPlaceholder")}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-ui-sm text-muted-foreground">
                {workflows.length === 0
                  ? t("workspace:workflowBuilder_empty")
                  : t("workspace:apps_noResults")}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {filtered.map((workflow) => (
                  <li key={workflow.id}>
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedNodeId(null);
                        setConnectFrom(null);
                        setActiveWorkflow(workflow.id);
                      }}
                      aria-current={workflow.id === activeWorkflow?.id ? "true" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                        workflow.id === activeWorkflow?.id
                          ? "bg-[var(--color-background-button-secondary)]"
                          : "hover:bg-[var(--color-background-button-secondary-hover)]",
                      )}
                    >
                      <span className="truncate text-ui font-medium text-foreground">
                        {workflow.name}
                      </span>
                      <span className="text-ui-xs text-muted-foreground">
                        {t("workspace:workflowBuilder_nodeCount", {
                          value0: workflow.nodes.length,
                        })}{" "}
                        · {new Date(workflow.updatedAt).toLocaleString(formatLocale)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          {activeWorkflow ? (
            <>
              <div className="flex items-center gap-1.5 px-6 pt-4 pb-2 sm:px-8">
                <input
                  value={activeWorkflow.name}
                  onChange={(event) => renameWorkflow(activeWorkflow.id, event.currentTarget.value)}
                  aria-label={t("workspace:workflowBuilder_namePlaceholder")}
                  placeholder={t("workspace:workflowBuilder_namePlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:workflowBuilder_export")}
                  onClick={exportWorkflow}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:workflowBuilder_delete")}
                  onClick={() => setPendingDelete(activeWorkflow)}
                >
                  <TrashCanIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col border-t border-[color:var(--color-border)] lg:flex-row">
                <div
                  ref={surfaceRef}
                  className={cn(
                    "relative min-h-0 flex-1 touch-none overflow-hidden bg-[var(--color-background-surface-secondary)]",
                    pan ? "cursor-grabbing" : "cursor-grab",
                  )}
                  style={{
                    backgroundImage:
                      "radial-gradient(circle, var(--color-border) 1px, transparent 1px)",
                    backgroundSize: "20px 20px",
                    backgroundPosition: `${panOffset.x}px ${panOffset.y}px`,
                  }}
                  onPointerDown={startPan}
                  onPointerMove={onSurfacePointerMove}
                  onPointerUp={onSurfacePointerUp}
                >
                  <div
                    onPointerDown={(event) => event.stopPropagation()}
                    className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-surface)]/95 p-1.5 shadow-sm backdrop-blur"
                  >
                    {WORKFLOW_NODE_KINDS.map((kind) => (
                      <Button
                        key={kind}
                        variant="ghost"
                        size="sm"
                        shape="capsule"
                        onClick={() => addNodeAtCenter(kind)}
                      >
                        <CentralIcon name={NODE_META[kind].icon} className="size-3.5" />
                        {t(`workspace:${NODE_META[kind].labelKey}`)}
                      </Button>
                    ))}
                  </div>

                  {connectFrom !== null ? (
                    <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[color:var(--color-border)] bg-[var(--color-background-surface)] px-3 py-1 text-ui-xs text-muted-foreground shadow-sm">
                      {t("workspace:workflowBuilder_connectHint")}
                    </div>
                  ) : null}

                  <div
                    className="absolute top-0 left-0 origin-top-left"
                    style={{ transform: `translate(${panOffset.x}px, ${panOffset.y}px)` }}
                  >
                    <svg
                      aria-hidden="true"
                      className="pointer-events-none absolute top-0 left-0 overflow-visible"
                      width={1}
                      height={1}
                    >
                      <defs>
                        <marker
                          id="workflow-edge-arrow"
                          viewBox="0 0 10 10"
                          refX="9"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--color-text-tertiary)" />
                        </marker>
                      </defs>
                      {edges.map((edge) => {
                        const source = nodes.find((node) => node.id === edge.source);
                        const target = nodes.find((node) => node.id === edge.target);
                        if (!source || !target) return null;
                        const x1 = source.x + NODE_WIDTH / 2;
                        const y1 = source.y + NODE_HEIGHT / 2;
                        const x2 = target.x + NODE_WIDTH / 2;
                        const y2 = target.y + NODE_HEIGHT / 2;
                        return (
                          <g key={edge.id} className="pointer-events-auto">
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke="var(--color-text-tertiary)"
                              strokeWidth={1.5}
                              markerEnd="url(#workflow-edge-arrow)"
                            />
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke="transparent"
                              strokeWidth={12}
                              className="cursor-pointer"
                              onClick={() => removeEdge(edge.id)}
                            >
                              <title>{t("workspace:workflowBuilder_removeConnection")}</title>
                            </line>
                          </g>
                        );
                      })}
                    </svg>

                    {nodes.map((node) => {
                      const isDragged = drag?.id === node.id;
                      const offset = isDragged ? dragDelta : { dx: 0, dy: 0 };
                      const meta = NODE_META[node.kind];
                      const connecting = connectFrom !== null && connectFrom !== node.id;
                      return (
                        <div
                          key={node.id}
                          role="group"
                          aria-label={node.title}
                          onPointerDown={(event) => {
                            event.stopPropagation();
                            setSelectedNodeId(node.id);
                            if (connecting) {
                              event.preventDefault();
                              addEdge(connectFrom, node.id);
                              setConnectFrom(null);
                            }
                          }}
                          className={cn(
                            "absolute flex flex-col overflow-hidden rounded-lg border bg-[var(--color-background-surface)] shadow-sm",
                            selectedNodeId === node.id
                              ? "border-[color:var(--color-text-accent)] ring-2 ring-[color:var(--color-text-accent)]/30"
                              : "border-[color:var(--color-border)]",
                            connecting && "cursor-crosshair ring-2 ring-dashed",
                          )}
                          style={{
                            left: node.x + offset.dx,
                            top: node.y + offset.dy,
                            width: NODE_WIDTH,
                            height: NODE_HEIGHT,
                          }}
                        >
                          <div
                            className="flex shrink-0 cursor-grab items-center gap-1.5 border-b border-[color:var(--color-border)] px-2 py-1.5 active:cursor-grabbing"
                            onPointerDown={(event) => {
                              event.preventDefault();
                              event.stopPropagation();
                              surfaceRef.current?.setPointerCapture(event.pointerId);
                              setSelectedNodeId(node.id);
                              setDrag({
                                id: node.id,
                                startX: event.clientX,
                                startY: event.clientY,
                                originX: node.x,
                                originY: node.y,
                              });
                            }}
                          >
                            <span
                              className="flex size-5 shrink-0 items-center justify-center rounded"
                              style={{
                                backgroundColor: `color-mix(in srgb, ${meta.accent} 16%, transparent)`,
                                color: meta.accent,
                              }}
                            >
                              <CentralIcon name={meta.icon} className="size-3.5" />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-ui-xs font-medium text-foreground">
                              {node.title}
                            </span>
                            {selectedNodeId === node.id ? (
                              <button
                                type="button"
                                aria-label={t("workspace:workflowBuilder_connect")}
                                title={t("workspace:workflowBuilder_connect")}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  setConnectFrom(node.id);
                                }}
                                onPointerDown={(event) => event.stopPropagation()}
                                className="rounded p-0.5 text-muted-foreground hover:text-foreground"
                              >
                                <CentralIcon name="chain-link-3" className="size-3.5" />
                              </button>
                            ) : null}
                            <button
                              type="button"
                              aria-label={t("workspace:workflowBuilder_removeNode")}
                              onClick={(event) => {
                                event.stopPropagation();
                                removeNode(node.id);
                              }}
                              onPointerDown={(event) => event.stopPropagation()}
                              className="rounded p-0.5 text-muted-foreground hover:text-[var(--color-text-danger)]"
                            >
                              <TrashCanIcon className="size-3.5" />
                            </button>
                          </div>
                          <div className="flex min-h-0 flex-1 flex-col gap-1 p-2">
                            <span className="text-ui-xs font-medium text-muted-foreground">
                              {t(`workspace:${meta.labelKey}`)}
                            </span>
                            <p className="line-clamp-3 text-ui-xs whitespace-pre-wrap text-foreground">
                              {node.text}
                            </p>
                            {node.kind === "agent" ? (
                              <span className="mt-auto truncate text-ui-xs text-muted-foreground">
                                {node.provider.trim().length > 0
                                  ? `${node.provider}${node.model ? ` · ${node.model}` : ""}`
                                  : t("workspace:workflowBuilder_noAgent")}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                <aside className="flex w-full shrink-0 flex-col gap-4 overflow-y-auto border-t border-[color:var(--color-border)] p-4 lg:w-80 lg:border-t-0 lg:border-l">
                  {selectedNode ? (
                    <div className="flex flex-col gap-3">
                      <h2 className="text-ui font-semibold text-foreground">
                        {t("workspace:workflowBuilder_inspector")}
                      </h2>
                      <Field label={t("workspace:workflowBuilder_nodeTitle")}>
                        <input
                          value={selectedNode.title}
                          onChange={(event) =>
                            updateNode(selectedNode.id, { title: event.currentTarget.value })
                          }
                          className="w-full rounded-md border border-[color:var(--color-border)] bg-transparent px-2 py-1 text-ui-sm text-foreground outline-none"
                        />
                      </Field>
                      <Field label={t(`workspace:${nodeTextLabelKey(selectedNode.kind)}`)}>
                        <textarea
                          value={selectedNode.text}
                          onChange={(event) =>
                            updateNode(selectedNode.id, { text: event.currentTarget.value })
                          }
                          rows={4}
                          className="w-full resize-none rounded-md border border-[color:var(--color-border)] bg-transparent px-2 py-1 text-ui-sm text-foreground outline-none"
                        />
                      </Field>
                      {selectedNode.kind === "agent" ? (
                        <>
                          <Field label={t("workspace:workflowBuilder_provider")}>
                            <input
                              value={selectedNode.provider}
                              onChange={(event) =>
                                updateNode(selectedNode.id, {
                                  provider: event.currentTarget.value,
                                })
                              }
                              placeholder="codex"
                              className="w-full rounded-md border border-[color:var(--color-border)] bg-transparent px-2 py-1 text-ui-sm text-foreground outline-none"
                            />
                          </Field>
                          <Field label={t("workspace:workflowBuilder_model")}>
                            <input
                              value={selectedNode.model}
                              onChange={(event) =>
                                updateNode(selectedNode.id, { model: event.currentTarget.value })
                              }
                              placeholder="gpt-5-codex"
                              className="w-full rounded-md border border-[color:var(--color-border)] bg-transparent px-2 py-1 text-ui-sm text-foreground outline-none"
                            />
                          </Field>
                        </>
                      ) : null}
                    </div>
                  ) : (
                    <p className="text-ui-sm text-muted-foreground">
                      {t("workspace:workflowBuilder_selectNode")}
                    </p>
                  )}

                  <div className="flex flex-col gap-1.5">
                    <h3 className="text-ui-xs font-medium tracking-wide text-muted-foreground uppercase">
                      {t("workspace:workflowBuilder_checks")}
                    </h3>
                    {issues.length === 0 ? (
                      <p className="text-ui-xs text-muted-foreground">
                        {t("workspace:workflowBuilder_noIssues")}
                      </p>
                    ) : (
                      <ul className="flex flex-col gap-1">
                        {issues.map((issue) => (
                          <li
                            key={`${issue.messageKey}-${issue.nodeId ?? "workflow"}-${issue.detail ?? ""}`}
                            className={cn(
                              "rounded-md px-2 py-1 text-ui-xs",
                              issue.severity === "error"
                                ? "bg-[color:var(--color-background-danger)] text-[var(--color-text-danger)]"
                                : "bg-[var(--color-background-surface-secondary)] text-muted-foreground",
                            )}
                          >
                            {t(`workspace:${issue.messageKey}`)}
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </aside>
              </div>
            </>
          ) : (
            <Empty className="min-h-0 flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <AddPlusIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("workspace:workflowBuilder_empty")}</EmptyTitle>
                <EmptyDescription>
                  {t("workspace:workflowBuilder_emptyDescription")}
                </EmptyDescription>
              </EmptyHeader>
              <Button variant="subtle" size="sm" onClick={() => createWorkflow()}>
                <AddPlusIcon className="size-3.5" aria-hidden="true" />
                {t("workspace:workflowBuilder_new")}
              </Button>
            </Empty>
          )}
        </section>
      </div>

      <AlertDialog
        open={pendingDelete !== null}
        onOpenChange={(open) => {
          if (!open) setPendingDelete(null);
        }}
      >
        <AlertDialogPopup>
          <AlertDialogHeader>
            <AlertDialogTitle>{t("workspace:workflowBuilder_deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workspace:workflowBuilder_deleteDescription", {
                value0: pendingDelete?.name ?? "",
              })}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogClose render={<Button variant="outline" size="sm" />}>
              {t("common:form_cancel")}
            </AlertDialogClose>
            <Button
              variant="destructive"
              size="sm"
              onClick={() => {
                if (!pendingDelete) return;
                const workflow = pendingDelete;
                deleteWorkflow(workflow.id);
                setPendingDelete(null);
                showUndoToast(`workflow-delete:${workflow.id}`, {
                  message: t("workspace:workflowBuilder_deleted"),
                  onUndo: () => {
                    restoreWorkflow(workflow);
                    return true;
                  },
                });
              }}
            >
              {t("workspace:workflowBuilder_delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </LibrarySurface>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-ui-xs font-medium text-muted-foreground">{label}</span>
      {children}
    </label>
  );
}
