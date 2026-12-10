// FILE: KnowledgeGraphView.tsx
// Purpose: The `/knowledge-graph` route: a force-laid-out graph of notes linked with
//          `[[wiki links]]`, plus backlinks and outgoing links for the selected note.
// Layer: Knowledge Graph UI route surface
// Exports: KnowledgeGraphView

import { useNavigate } from "@tanstack/react-router";
import { useMemo, useState } from "react";

import { useTranslation } from "~/i18n";
import {
  backlinksFor,
  buildKnowledgeGraph,
  layoutGraph,
  outgoingFor,
} from "~/knowledgeGraph.logic";
import { useNotesStore } from "~/notesStore";
import { AddPlusIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import { LibrarySurface } from "../LibrarySurface";
import { Button } from "../ui/button";
import { Empty, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from "../ui/empty";
import { SearchInput } from "../ui/search-input";

const GRAPH_WIDTH = 900;
const GRAPH_HEIGHT = 600;

export function KnowledgeGraphView() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const notes = useNotesStore((state) => state.notes);
  const createNote = useNotesStore((state) => state.createNote);
  const [query, setQuery] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const displayTitle = (id: string): string => {
    const note = notes.find((entry) => entry.id === id);
    const title = note?.title.trim() ?? "";
    return title.length > 0 ? title : t("workspace:notes_untitled");
  };

  const graph = useMemo(
    () =>
      buildKnowledgeGraph(
        notes.map((note) => ({ id: note.id, title: note.title, body: note.body })),
      ),
    [notes],
  );
  const positions = useMemo(
    () => layoutGraph(graph.nodes, graph.edges, { width: GRAPH_WIDTH, height: GRAPH_HEIGHT }),
    [graph],
  );

  const selected = graph.nodes.find((node) => node.id === selectedId) ?? graph.nodes[0] ?? null;
  const needle = query.trim().toLowerCase();
  const matches = (id: string) =>
    needle.length === 0 || displayTitle(id).toLowerCase().includes(needle);
  const selectedNote = selected ? (notes.find((note) => note.id === selected.id) ?? null) : null;

  return (
    <LibrarySurface path="/knowledge-graph">
      <div className="flex min-h-0 flex-1 flex-col">
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-[color:var(--color-border)] px-6 py-4">
          <div className="min-w-0">
            <h1 className="truncate text-ui-lg font-semibold text-foreground">
              {t("workspace:knowledgeGraph_title")}
            </h1>
            <p className="text-ui-xs text-muted-foreground">
              {t("workspace:knowledgeGraph_summary", {
                value0: graph.nodes.length,
                value1: graph.edges.length,
              })}
            </p>
          </div>
          <div className="w-full max-w-64 sm:w-64">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t("workspace:knowledgeGraph_searchPlaceholder")}
              aria-label={t("workspace:knowledgeGraph_searchPlaceholder")}
            />
          </div>
        </header>

        {notes.length === 0 ? (
          <Empty className="min-h-0 flex-1">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <AddPlusIcon aria-hidden="true" />
              </EmptyMedia>
              <EmptyTitle>{t("workspace:knowledgeGraph_empty")}</EmptyTitle>
              <EmptyDescription>{t("workspace:knowledgeGraph_emptyDescription")}</EmptyDescription>
            </EmptyHeader>
            <Button
              variant="subtle"
              size="sm"
              onClick={() => {
                const id = createNote();
                void navigate({ to: "/notes", search: { noteId: id } });
              }}
            >
              <AddPlusIcon className="size-3.5" aria-hidden="true" />
              {t("workspace:notes_new")}
            </Button>
          </Empty>
        ) : (
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1 overflow-hidden bg-[var(--color-background-surface-secondary)]">
              <svg
                viewBox={`0 0 ${GRAPH_WIDTH} ${GRAPH_HEIGHT}`}
                role="img"
                aria-label={t("workspace:knowledgeGraph_title")}
                className="size-full"
              >
                <defs>
                  <marker
                    id="knowledge-graph-arrow"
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
                {graph.edges.map((edge) => {
                  const from = positions[edge.source];
                  const to = positions[edge.target];
                  if (!from || !to) return null;
                  const dim =
                    (needle.length > 0 && !matches(edge.source) && !matches(edge.target)) ||
                    (selected !== null &&
                      selected.id !== edge.source &&
                      selected.id !== edge.target);
                  return (
                    <line
                      key={`${edge.source}->${edge.target}`}
                      x1={from.x}
                      y1={from.y}
                      x2={to.x}
                      y2={to.y}
                      stroke="var(--color-text-tertiary)"
                      strokeWidth={1}
                      markerEnd="url(#knowledge-graph-arrow)"
                      opacity={dim ? 0.15 : 0.55}
                    />
                  );
                })}
                {graph.nodes.map((node) => {
                  const point = positions[node.id];
                  if (!point) return null;
                  const radius = 6 + Math.min(node.degree, 8) * 1.5;
                  const isSelected = selected?.id === node.id;
                  const dim = needle.length > 0 && !matches(node.id);
                  return (
                    <g
                      key={node.id}
                      role="button"
                      tabIndex={0}
                      aria-label={displayTitle(node.id)}
                      aria-pressed={isSelected}
                      className="cursor-pointer outline-none"
                      opacity={dim ? 0.25 : 1}
                      onClick={() => setSelectedId(node.id)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          setSelectedId(node.id);
                        }
                      }}
                    >
                      <circle
                        cx={point.x}
                        cy={point.y}
                        r={radius}
                        fill={
                          isSelected
                            ? "var(--color-text-accent)"
                            : "var(--color-background-surface)"
                        }
                        stroke="var(--color-text-accent)"
                        strokeWidth={isSelected ? 2 : 1.25}
                      />
                      <text
                        x={point.x}
                        y={point.y + radius + 12}
                        textAnchor="middle"
                        fontSize={11}
                        fill="var(--color-text-foreground)"
                        className="pointer-events-none select-none"
                      >
                        {displayTitle(node.id).slice(0, 28)}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>

            <aside className="flex w-72 shrink-0 flex-col gap-4 overflow-y-auto border-l border-[color:var(--color-border)] p-4 sm:w-80">
              {selectedNote ? (
                <>
                  <div className="flex flex-col gap-1">
                    <h2 className="text-ui font-semibold text-foreground">
                      {displayTitle(selectedNote.id)}
                    </h2>
                    <p className="line-clamp-4 text-ui-xs whitespace-pre-wrap text-muted-foreground">
                      {selectedNote.body.trim().length > 0
                        ? selectedNote.body
                        : t("workspace:notes_bodyPlaceholder")}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="mt-2 self-start"
                      onClick={() =>
                        void navigate({
                          to: "/notes",
                          search: { noteId: selectedNote.id },
                        })
                      }
                    >
                      {t("workspace:knowledgeGraph_openNote")}
                    </Button>
                  </div>

                  <LinkSection
                    title={t("workspace:knowledgeGraph_backlinks")}
                    empty={t("workspace:knowledgeGraph_noBacklinks")}
                    ids={backlinksFor(graph, selectedNote.id)}
                    onSelect={setSelectedId}
                    labelFor={displayTitle}
                  />
                  <LinkSection
                    title={t("workspace:knowledgeGraph_outgoing")}
                    empty={t("workspace:knowledgeGraph_noOutgoing")}
                    ids={outgoingFor(graph, selectedNote.id)}
                    onSelect={setSelectedId}
                    labelFor={displayTitle}
                  />
                  {graph.unresolved.length > 0 ? (
                    <div className="flex flex-col gap-1.5">
                      <h3 className="text-ui-xs font-medium tracking-wide text-muted-foreground uppercase">
                        {t("workspace:knowledgeGraph_unresolved")}
                      </h3>
                      <ul className="flex flex-wrap gap-1">
                        {graph.unresolved.slice(0, 12).map((entry) => (
                          <li
                            key={`${entry.source}:${entry.target}`}
                            className="rounded-md border border-dashed border-[color:var(--color-border)] px-1.5 py-0.5 text-ui-xs text-muted-foreground"
                          >
                            {entry.target}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </>
              ) : null}
            </aside>
          </div>
        )}
      </div>
    </LibrarySurface>
  );
}

function LinkSection({
  title,
  empty,
  ids,
  onSelect,
  labelFor,
}: {
  title: string;
  empty: string;
  ids: readonly string[];
  onSelect: (id: string) => void;
  labelFor: (id: string) => string;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <h3 className="text-ui-xs font-medium tracking-wide text-muted-foreground uppercase">
        {title}
      </h3>
      {ids.length === 0 ? (
        <p className="text-ui-xs text-muted-foreground">{empty}</p>
      ) : (
        <ul className="flex flex-col gap-0.5">
          {ids.map((id) => (
            <li key={id}>
              <button
                type="button"
                onClick={() => onSelect(id)}
                className={cn(
                  "w-full truncate rounded-md px-1.5 py-1 text-left text-ui-sm text-foreground",
                  "hover:bg-[var(--color-background-button-secondary-hover)]",
                )}
              >
                {labelFor(id)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
