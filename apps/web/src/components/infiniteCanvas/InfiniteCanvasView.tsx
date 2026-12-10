// FILE: InfiniteCanvasView.tsx
// Purpose: The `/infinite-canvas` route: pan/zoom boards of draggable cards (text, image,
//          document, node, agent output) connected by edges, saved on this device.
// Layer: Infinite Canvas UI route surface
// Exports: InfiniteCanvasView

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

import { useTranslation } from "~/i18n";
import {
  DEFAULT_VIEWPORT,
  filterCanvasDocuments,
  MAX_ZOOM,
  MIN_ZOOM,
  type CanvasCard,
  type CanvasCardKind,
  type CanvasDocument,
  type CanvasViewport,
} from "~/infiniteCanvas.logic";
import { useInfiniteCanvasStore } from "~/infiniteCanvasStore";
import { useNotesStore } from "~/notesStore";
import { CentralIcon } from "~/lib/central-icons";
import { AddPlusIcon, MinusIcon, PlusIcon, TrashCanIcon } from "~/lib/icons";
import { showUndoToast } from "~/lib/threadUndoToast";
import { cn } from "~/lib/utils";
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

const CARD_KIND_META: Record<CanvasCardKind, { readonly icon: string; readonly labelKey: string }> =
  {
    text: { icon: "paragraph", labelKey: "canvasApp_cardText" },
    image: { icon: "add-image", labelKey: "canvasApp_cardImage" },
    document: { icon: "book", labelKey: "canvasApp_cardDocument" },
    node: { icon: "circles-three", labelKey: "canvasApp_cardNode" },
    agent: { icon: "robot-3", labelKey: "canvasApp_cardAgent" },
  };

const CARD_KINDS = Object.keys(CARD_KIND_META) as CanvasCardKind[];

type DragState = {
  readonly id: string;
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
  readonly zoom: number;
};

type PanState = {
  readonly startX: number;
  readonly startY: number;
  readonly originX: number;
  readonly originY: number;
};

function cardCenter(card: CanvasCard, offset: { dx: number; dy: number }) {
  return {
    x: card.x + offset.dx + card.width / 2,
    y: card.y + offset.dy + card.height / 2,
  };
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.addEventListener("load", () =>
      resolve(typeof reader.result === "string" ? reader.result : ""),
    );
    reader.addEventListener("error", () => reject(reader.error));
    reader.readAsDataURL(file);
  });
}

export function InfiniteCanvasView() {
  const { t, formatLocale } = useTranslation();
  const canvases = useInfiniteCanvasStore((state) => state.canvases);
  const activeCanvasId = useInfiniteCanvasStore((state) => state.activeCanvasId);
  const createCanvas = useInfiniteCanvasStore((state) => state.createCanvas);
  const renameCanvas = useInfiniteCanvasStore((state) => state.renameCanvas);
  const deleteCanvas = useInfiniteCanvasStore((state) => state.deleteCanvas);
  const restoreCanvas = useInfiniteCanvasStore((state) => state.restoreCanvas);
  const setActiveCanvas = useInfiniteCanvasStore((state) => state.setActiveCanvas);
  const addCard = useInfiniteCanvasStore((state) => state.addCard);
  const moveCard = useInfiniteCanvasStore((state) => state.moveCard);
  const updateCard = useInfiniteCanvasStore((state) => state.updateCard);
  const removeCard = useInfiniteCanvasStore((state) => state.removeCard);
  const addEdge = useInfiniteCanvasStore((state) => state.addEdge);
  const removeEdge = useInfiniteCanvasStore((state) => state.removeEdge);
  const setViewport = useInfiniteCanvasStore((state) => state.setViewport);
  const notes = useNotesStore((state) => state.notes);

  const [query, setQuery] = useState("");
  const [selectedCardId, setSelectedCardId] = useState<string | null>(null);
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [pendingDelete, setPendingDelete] = useState<CanvasDocument | null>(null);
  const [drag, setDrag] = useState<DragState | null>(null);
  const [dragDelta, setDragDelta] = useState({ dx: 0, dy: 0 });
  const [pan, setPan] = useState<PanState | null>(null);
  const [view, setView] = useState<CanvasViewport>(DEFAULT_VIEWPORT);

  const surfaceRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef(view);
  viewRef.current = view;
  const dragDeltaRef = useRef(dragDelta);
  dragDeltaRef.current = dragDelta;
  const viewCommitTimer = useRef<number | null>(null);

  const activeCanvas = canvases.find((canvas) => canvas.id === activeCanvasId) ?? null;
  const activeId = activeCanvas?.id ?? null;

  // The viewport is local while panning and committed to the store when the gesture ends.
  useEffect(() => {
    const stored = useInfiniteCanvasStore
      .getState()
      .canvases.find((canvas) => canvas.id === activeId);
    setView(stored?.viewport ?? DEFAULT_VIEWPORT);
  }, [activeId]);

  const commitView = () => {
    if (viewCommitTimer.current !== null) {
      window.clearTimeout(viewCommitTimer.current);
      viewCommitTimer.current = null;
    }
    setViewport(viewRef.current);
  };

  const scheduleViewCommit = (next: CanvasViewport) => {
    if (viewCommitTimer.current !== null) window.clearTimeout(viewCommitTimer.current);
    viewCommitTimer.current = window.setTimeout(() => {
      viewCommitTimer.current = null;
      setViewport(next);
    }, 250);
  };

  useEffect(() => {
    if (!drag && !pan) return;
    const onMove = (event: PointerEvent) => {
      if (drag) {
        setDragDelta({
          dx: (event.clientX - drag.startX) / drag.zoom,
          dy: (event.clientY - drag.startY) / drag.zoom,
        });
      } else if (pan) {
        setView({
          x: pan.originX + (event.clientX - pan.startX),
          y: pan.originY + (event.clientY - pan.startY),
          zoom: viewRef.current.zoom,
        });
      }
    };
    const onUp = () => {
      if (drag) {
        const delta = dragDeltaRef.current;
        moveCard(drag.id, drag.originX + delta.dx, drag.originY + delta.dy);
      }
      if (pan) commitView();
      setDrag(null);
      setDragDelta({ dx: 0, dy: 0 });
      setPan(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp, { once: true });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    };
    // `commitView` reads the latest viewport through refs.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [drag, pan, moveCard]);

  useEffect(() => {
    if (connectFrom === null) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setConnectFrom(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [connectFrom]);

  const filtered = useMemo(() => filterCanvasDocuments(canvases, query), [canvases, query]);
  const cards = activeCanvas?.cards ?? [];
  const edges = activeCanvas?.edges ?? [];

  const selectCanvas = (id: string) => {
    if (id === activeCanvasId) return;
    commitView();
    setSelectedCardId(null);
    setConnectFrom(null);
    setActiveCanvas(id);
  };

  const addCardAtCenter = (kind: CanvasCardKind) => {
    const rect = surfaceRef.current?.getBoundingClientRect();
    const zoom = viewRef.current.zoom;
    const centerX = rect ? rect.width / 2 : 400;
    const centerY = rect ? rect.height / 2 : 300;
    const x = (centerX - viewRef.current.x) / zoom - 130;
    const y = (centerY - viewRef.current.y) / zoom - 80;
    const id = addCard(kind, x, y);
    if (id) setSelectedCardId(id);
  };

  const zoomBy = (factor: number) => {
    const next = {
      ...viewRef.current,
      zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, viewRef.current.zoom * factor)),
    };
    setView(next);
    scheduleViewCommit(next);
  };

  const resetView = () => {
    setView(DEFAULT_VIEWPORT);
    scheduleViewCommit(DEFAULT_VIEWPORT);
  };

  const startDrag = (event: ReactPointerEvent<HTMLElement>, card: CanvasCard) => {
    if (event.button !== 0) return;
    event.preventDefault();
    event.stopPropagation();
    setSelectedCardId(card.id);
    setDrag({
      id: card.id,
      startX: event.clientX,
      startY: event.clientY,
      originX: card.x,
      originY: card.y,
      zoom: view.zoom,
    });
  };

  return (
    <LibrarySurface path="/infinite-canvas">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-[color:var(--color-border)] sm:w-72">
          <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-3">
            <div className="min-w-0">
              <h1 className="truncate text-ui-lg font-semibold text-foreground">
                {t("workspace:canvasApp_title")}
              </h1>
              <p className="text-ui-xs text-muted-foreground">
                {t("workspace:canvasApp_count", { value0: canvases.length })}
              </p>
            </div>
            <Button
              variant="subtle"
              size="icon-sm"
              shape="capsule"
              aria-label={t("workspace:canvasApp_new")}
              onClick={() => createCanvas()}
            >
              <AddPlusIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="px-3 pb-3">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t("workspace:canvasApp_searchPlaceholder")}
              aria-label={t("workspace:canvasApp_searchPlaceholder")}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-ui-sm text-muted-foreground">
                {canvases.length === 0
                  ? t("workspace:canvasApp_empty")
                  : t("workspace:apps_noResults")}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {filtered.map((canvas) => (
                  <li key={canvas.id}>
                    <button
                      type="button"
                      onClick={() => selectCanvas(canvas.id)}
                      aria-current={canvas.id === activeCanvas?.id ? "true" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                        canvas.id === activeCanvas?.id
                          ? "bg-[var(--color-background-button-secondary)]"
                          : "hover:bg-[var(--color-background-button-secondary-hover)]",
                      )}
                    >
                      <span className="truncate text-ui font-medium text-foreground">
                        {canvas.name}
                      </span>
                      <span className="text-ui-xs text-muted-foreground">
                        {t("workspace:canvasApp_cardCount", { value0: canvas.cards.length })} ·{" "}
                        {new Date(canvas.updatedAt).toLocaleString(formatLocale)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          {activeCanvas ? (
            <>
              <div className="flex items-center gap-1.5 px-6 pt-4 pb-2 sm:px-8">
                <input
                  value={activeCanvas.name}
                  onChange={(event) => renameCanvas(activeCanvas.id, event.currentTarget.value)}
                  aria-label={t("workspace:canvasApp_namePlaceholder")}
                  placeholder={t("workspace:canvasApp_namePlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:canvasApp_delete")}
                  onClick={() => setPendingDelete(activeCanvas)}
                >
                  <TrashCanIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div
                ref={surfaceRef}
                className={cn(
                  "relative min-h-0 flex-1 overflow-hidden border-t border-[color:var(--color-border)] bg-[var(--color-background-surface-secondary)]",
                  pan ? "cursor-grabbing" : "cursor-grab",
                )}
                style={{
                  backgroundImage:
                    "radial-gradient(circle, var(--color-border) 1px, transparent 1px)",
                  backgroundSize: `${24 * view.zoom}px ${24 * view.zoom}px`,
                  backgroundPosition: `${view.x}px ${view.y}px`,
                }}
                onPointerDown={(event) => {
                  if (event.button !== 0) return;
                  setSelectedCardId(null);
                  setConnectFrom(null);
                  setPan({
                    startX: event.clientX,
                    startY: event.clientY,
                    originX: view.x,
                    originY: view.y,
                  });
                }}
                onWheel={(event) => {
                  event.preventDefault();
                  const rect = surfaceRef.current?.getBoundingClientRect();
                  const px = rect ? event.clientX - rect.left : 0;
                  const py = rect ? event.clientY - rect.top : 0;
                  const current = viewRef.current;
                  const nextZoom = Math.min(
                    MAX_ZOOM,
                    Math.max(MIN_ZOOM, current.zoom * (event.deltaY < 0 ? 1.1 : 0.9)),
                  );
                  const worldX = (px - current.x) / current.zoom;
                  const worldY = (py - current.y) / current.zoom;
                  const next = {
                    x: px - worldX * nextZoom,
                    y: py - worldY * nextZoom,
                    zoom: nextZoom,
                  };
                  setView(next);
                  scheduleViewCommit(next);
                }}
              >
                <div
                  onPointerDown={(event) => event.stopPropagation()}
                  className="absolute top-3 left-3 z-20 flex flex-wrap items-center gap-1.5 rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-surface)]/95 p-1.5 shadow-sm backdrop-blur"
                >
                  {CARD_KINDS.map((kind) => (
                    <Button
                      key={kind}
                      variant="ghost"
                      size="sm"
                      shape="capsule"
                      onClick={() => addCardAtCenter(kind)}
                    >
                      <CentralIcon name={CARD_KIND_META[kind].icon} className="size-3.5" />
                      {t(`workspace:${CARD_KIND_META[kind].labelKey}`)}
                    </Button>
                  ))}
                </div>

                <div
                  onPointerDown={(event) => event.stopPropagation()}
                  className="absolute right-3 bottom-3 z-20 flex items-center gap-1 rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-surface)]/95 p-1 shadow-sm backdrop-blur"
                >
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("workspace:canvasApp_zoomOut")}
                    onClick={() => zoomBy(1 / 1.2)}
                  >
                    <MinusIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                  <button
                    type="button"
                    onClick={resetView}
                    className="min-w-12 rounded px-1 text-ui-xs tabular-nums text-muted-foreground hover:text-foreground"
                  >
                    {Math.round(view.zoom * 100)}%
                  </button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("workspace:canvasApp_zoomIn")}
                    onClick={() => zoomBy(1.2)}
                  >
                    <PlusIcon className="size-3.5" aria-hidden="true" />
                  </Button>
                </div>

                {connectFrom !== null ? (
                  <div className="pointer-events-none absolute top-3 left-1/2 z-20 -translate-x-1/2 rounded-full border border-[color:var(--color-border)] bg-[var(--color-background-surface)] px-3 py-1 text-ui-xs text-muted-foreground shadow-sm">
                    {t("workspace:canvasApp_connectHint")}
                  </div>
                ) : null}

                <div
                  className="absolute top-0 left-0 origin-top-left"
                  style={{
                    transform: `translate(${view.x}px, ${view.y}px) scale(${view.zoom})`,
                  }}
                >
                  <svg
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-0 overflow-visible"
                    width={1}
                    height={1}
                  >
                    <defs>
                      <marker
                        id="canvas-edge-arrow"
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
                      const source = cards.find((card) => card.id === edge.source);
                      const target = cards.find((card) => card.id === edge.target);
                      if (!source || !target) return null;
                      const from = cardCenter(source, { dx: 0, dy: 0 });
                      const to = cardCenter(target, { dx: 0, dy: 0 });
                      return (
                        <g key={edge.id} className="pointer-events-auto">
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            stroke="var(--color-text-tertiary)"
                            strokeWidth={1.5}
                            markerEnd="url(#canvas-edge-arrow)"
                          />
                          <line
                            x1={from.x}
                            y1={from.y}
                            x2={to.x}
                            y2={to.y}
                            stroke="transparent"
                            strokeWidth={12}
                            className="cursor-pointer"
                            onClick={() => removeEdge(edge.id)}
                          >
                            <title>{t("workspace:canvasApp_removeConnection")}</title>
                          </line>
                        </g>
                      );
                    })}
                  </svg>

                  {cards.map((card) => {
                    const isDragged = drag?.id === card.id;
                    const offset = isDragged ? dragDelta : { dx: 0, dy: 0 };
                    return (
                      <CanvasCardView
                        key={card.id}
                        card={card}
                        notes={notes}
                        x={card.x + offset.dx}
                        y={card.y + offset.dy}
                        selected={selectedCardId === card.id}
                        connectFrom={connectFrom}
                        onStartDrag={startDrag}
                        onSelect={() => setSelectedCardId(card.id)}
                        onConnect={() => {
                          if (connectFrom === null) return;
                          addEdge(connectFrom, card.id);
                          setConnectFrom(null);
                        }}
                        onDelete={() => removeCard(card.id)}
                        onUpdate={(patch) => updateCard(card.id, patch)}
                        onStartConnect={() => setConnectFrom(card.id)}
                        t={t}
                      />
                    );
                  })}
                </div>
              </div>
            </>
          ) : (
            <Empty className="min-h-0 flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <AddPlusIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("workspace:canvasApp_empty")}</EmptyTitle>
                <EmptyDescription>{t("workspace:canvasApp_emptyDescription")}</EmptyDescription>
              </EmptyHeader>
              <Button variant="subtle" size="sm" onClick={() => createCanvas()}>
                <AddPlusIcon className="size-3.5" aria-hidden="true" />
                {t("workspace:canvasApp_new")}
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
            <AlertDialogTitle>{t("workspace:canvasApp_deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workspace:canvasApp_deleteDescription", { value0: pendingDelete?.name ?? "" })}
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
                const canvas = pendingDelete;
                deleteCanvas(canvas.id);
                setPendingDelete(null);
                showUndoToast(`canvas-delete:${canvas.id}`, {
                  message: t("workspace:canvasApp_deleted"),
                  onUndo: () => {
                    restoreCanvas(canvas);
                    return true;
                  },
                });
              }}
            >
              {t("workspace:canvasApp_delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </LibrarySurface>
  );
}

function CanvasCardView({
  card,
  notes,
  x,
  y,
  selected,
  connectFrom,
  onStartDrag,
  onSelect,
  onConnect,
  onDelete,
  onUpdate,
  onStartConnect,
  t,
}: {
  card: CanvasCard;
  notes: ReturnType<typeof useNotesStore.getState>["notes"];
  x: number;
  y: number;
  selected: boolean;
  connectFrom: string | null;
  onStartDrag: (event: ReactPointerEvent<HTMLElement>, card: CanvasCard) => void;
  onSelect: () => void;
  onConnect: () => void;
  onDelete: () => void;
  onUpdate: (patch: Partial<Omit<CanvasCard, "id" | "kind">>) => void;
  onStartConnect: () => void;
  t: ReturnType<typeof useTranslation>["t"];
}) {
  const linkedNote =
    card.noteId === null ? null : (notes.find((note) => note.id === card.noteId) ?? null);
  const connecting = connectFrom !== null && connectFrom !== card.id;

  return (
    <div
      role="group"
      aria-label={card.title}
      onPointerDown={(event) => {
        event.stopPropagation();
        onSelect();
        if (connecting) {
          event.preventDefault();
          onConnect();
        }
      }}
      className={cn(
        "absolute flex flex-col overflow-hidden rounded-lg border bg-[var(--color-background-surface)] shadow-sm",
        selected
          ? "border-[color:var(--color-text-accent)] ring-2 ring-[color:var(--color-text-accent)]/30"
          : "border-[color:var(--color-border)]",
        connecting && "cursor-crosshair ring-2 ring-dashed ring-[color:var(--color-text-accent)]",
      )}
      style={{ left: x, top: y, width: card.width, height: card.height }}
    >
      <div
        className="flex shrink-0 cursor-grab items-center gap-1.5 border-b border-[color:var(--color-border)] px-2 py-1.5 active:cursor-grabbing"
        onPointerDown={(event) => onStartDrag(event, card)}
      >
        <span
          className="flex size-5 shrink-0 items-center justify-center rounded"
          style={{
            backgroundColor: `color-mix(in srgb, ${card.accent} 16%, transparent)`,
            color: card.accent,
          }}
        >
          <CentralIcon name={CARD_KIND_META[card.kind].icon} className="size-3.5" />
        </span>
        <input
          value={card.title}
          onChange={(event) => onUpdate({ title: event.currentTarget.value })}
          onPointerDown={(event) => event.stopPropagation()}
          aria-label={t("workspace:canvasApp_cardTitle")}
          className="min-w-0 flex-1 bg-transparent text-ui-xs font-medium text-foreground outline-none"
        />
        {selected ? (
          <button
            type="button"
            aria-label={t("workspace:canvasApp_connect")}
            title={t("workspace:canvasApp_connect")}
            onClick={(event) => {
              event.stopPropagation();
              onStartConnect();
            }}
            onPointerDown={(event) => event.stopPropagation()}
            className="rounded p-0.5 text-muted-foreground hover:text-foreground"
          >
            <CentralIcon name="chain-link-3" className="size-3.5" />
          </button>
        ) : null}
        <button
          type="button"
          aria-label={t("workspace:canvasApp_removeCard")}
          onClick={(event) => {
            event.stopPropagation();
            onDelete();
          }}
          onPointerDown={(event) => event.stopPropagation()}
          className="rounded p-0.5 text-muted-foreground hover:text-[var(--color-text-danger)]"
        >
          <TrashCanIcon className="size-3.5" />
        </button>
      </div>

      <div className="min-h-0 flex-1 overflow-auto p-2">
        {card.kind === "text" ? (
          <textarea
            value={card.text}
            onChange={(event) => onUpdate({ text: event.currentTarget.value })}
            placeholder={t("workspace:canvasApp_textPlaceholder")}
            className="size-full resize-none bg-transparent text-ui-sm leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
          />
        ) : card.kind === "agent" ? (
          <textarea
            value={card.text}
            onChange={(event) => onUpdate({ text: event.currentTarget.value })}
            placeholder={t("workspace:canvasApp_agentPlaceholder")}
            className="size-full resize-none bg-transparent font-mono text-ui-xs leading-relaxed text-foreground outline-none placeholder:text-muted-foreground"
          />
        ) : card.kind === "node" ? (
          <div className="flex h-full flex-col items-center justify-center gap-2">
            <input
              type="color"
              value={card.accent}
              onChange={(event) => onUpdate({ accent: event.currentTarget.value })}
              aria-label={t("workspace:canvasApp_nodeColor")}
              className="h-7 w-12 cursor-pointer rounded border border-[color:var(--color-border)] bg-transparent"
            />
            <span className="text-center text-ui-xs text-muted-foreground">
              {t("workspace:canvasApp_nodeHint")}
            </span>
          </div>
        ) : card.kind === "image" ? (
          card.text.startsWith("data:image/") ? (
            <img
              src={card.text}
              alt={card.title}
              className="size-full rounded object-contain"
              draggable={false}
            />
          ) : (
            <label className="flex size-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded border border-dashed border-[color:var(--color-border)] text-ui-xs text-muted-foreground hover:text-foreground">
              <CentralIcon name="add-image" className="size-5" />
              {t("workspace:canvasApp_chooseImage")}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(event) => {
                  const file = event.currentTarget.files?.[0];
                  if (!file) return;
                  void readFileAsDataUrl(file).then((dataUrl) => {
                    onUpdate({ text: dataUrl, title: file.name });
                  });
                }}
              />
            </label>
          )
        ) : (
          <div className="flex h-full flex-col gap-2">
            <select
              value={card.noteId ?? ""}
              onChange={(event) => onUpdate({ noteId: event.currentTarget.value || null })}
              aria-label={t("workspace:canvasApp_pickNote")}
              className="w-full rounded-md border border-[color:var(--color-border)] bg-transparent px-1.5 py-1 text-ui-xs text-foreground outline-none"
            >
              <option value="">{t("workspace:canvasApp_pickNote")}</option>
              {notes.map((note) => (
                <option key={note.id} value={note.id}>
                  {note.title.trim().length > 0 ? note.title : t("workspace:notes_untitled")}
                </option>
              ))}
            </select>
            <p className="min-h-0 flex-1 overflow-auto text-ui-xs whitespace-pre-wrap text-muted-foreground">
              {linkedNote ? linkedNote.body : t("workspace:canvasApp_noNote")}
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
