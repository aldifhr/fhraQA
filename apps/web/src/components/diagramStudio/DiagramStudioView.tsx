// FILE: DiagramStudioView.tsx
// Purpose: The `/diagram-studio` route: a diagram list beside a Mermaid editor with a
//          live SVG preview, templates, and SVG export.
// Layer: Diagram Studio UI route surface
// Exports: DiagramStudioView

import { useMemo, useState } from "react";

import { useTranslation } from "~/i18n";
import {
  DIAGRAM_TEMPLATES,
  filterDiagramDocuments,
  templateForKind,
  type DiagramDocument,
} from "~/diagramStudio.logic";
import { useDiagramStudioStore } from "~/diagramStudioStore";
import { AddPlusIcon, CopyIcon, DownloadIcon, TrashCanIcon } from "~/lib/icons";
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
import { MermaidPreview } from "./MermaidPreview";

function downloadSvg(svg: string, name: string) {
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = `${name.replaceAll(/[^\w.-]+/g, "-") || "diagram"}.svg`;
  anchor.click();
  URL.revokeObjectURL(url);
}

export function DiagramStudioView() {
  const { t, formatLocale } = useTranslation();
  const diagrams = useDiagramStudioStore((state) => state.diagrams);
  const activeDiagramId = useDiagramStudioStore((state) => state.activeDiagramId);
  const createDiagram = useDiagramStudioStore((state) => state.createDiagram);
  const updateDiagram = useDiagramStudioStore((state) => state.updateDiagram);
  const deleteDiagram = useDiagramStudioStore((state) => state.deleteDiagram);
  const restoreDiagram = useDiagramStudioStore((state) => state.restoreDiagram);
  const setActiveDiagram = useDiagramStudioStore((state) => state.setActiveDiagram);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<DiagramDocument | null>(null);
  const [renderedSvg, setRenderedSvg] = useState<string | null>(null);

  const filtered = useMemo(() => filterDiagramDocuments(diagrams, query), [diagrams, query]);
  const active = diagrams.find((diagram) => diagram.id === activeDiagramId) ?? null;

  const selectDiagram = (id: string) => setActiveDiagram(id);

  return (
    <LibrarySurface path="/diagram-studio">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-[color:var(--color-border)] sm:w-72">
          <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-3">
            <div className="min-w-0">
              <h1 className="truncate text-ui-lg font-semibold text-foreground">
                {t("workspace:diagramStudio_title")}
              </h1>
              <p className="text-ui-xs text-muted-foreground">
                {t("workspace:diagramStudio_count", { value0: diagrams.length })}
              </p>
            </div>
            <Button
              variant="subtle"
              size="icon-sm"
              shape="capsule"
              aria-label={t("workspace:diagramStudio_new")}
              onClick={() => createDiagram()}
            >
              <AddPlusIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="px-3 pb-3">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t("workspace:diagramStudio_searchPlaceholder")}
              aria-label={t("workspace:diagramStudio_searchPlaceholder")}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-ui-sm text-muted-foreground">
                {diagrams.length === 0
                  ? t("workspace:diagramStudio_empty")
                  : t("workspace:apps_noResults")}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {filtered.map((diagram) => (
                  <li key={diagram.id}>
                    <button
                      type="button"
                      onClick={() => selectDiagram(diagram.id)}
                      aria-current={diagram.id === active?.id ? "true" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                        diagram.id === active?.id
                          ? "bg-[var(--color-background-button-secondary)]"
                          : "hover:bg-[var(--color-background-button-secondary-hover)]",
                      )}
                    >
                      <span className="truncate text-ui font-medium text-foreground">
                        {diagram.name}
                      </span>
                      <span className="text-ui-xs text-muted-foreground">
                        {templateForKind(diagram.kind).label} ·{" "}
                        {new Date(diagram.updatedAt).toLocaleString(formatLocale)}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>

        <section className="flex min-h-0 min-w-0 flex-1 flex-col">
          {active ? (
            <>
              <div className="flex items-center gap-1.5 px-6 pt-4 pb-2 sm:px-8">
                <input
                  value={active.name}
                  onChange={(event) =>
                    updateDiagram(active.id, { name: event.currentTarget.value })
                  }
                  aria-label={t("workspace:diagramStudio_namePlaceholder")}
                  placeholder={t("workspace:diagramStudio_namePlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:diagramStudio_copySource")}
                  onClick={() => void navigator.clipboard?.writeText(active.source)}
                >
                  <CopyIcon className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:diagramStudio_download")}
                  disabled={renderedSvg === null}
                  onClick={() => {
                    if (renderedSvg !== null) downloadSvg(renderedSvg, active.name);
                  }}
                >
                  <DownloadIcon className="size-4" aria-hidden="true" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:diagramStudio_delete")}
                  onClick={() => setPendingDelete(active)}
                >
                  <TrashCanIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>

              <div className="flex flex-wrap gap-1.5 px-6 pb-3 sm:px-8">
                {DIAGRAM_TEMPLATES.map((template) => (
                  <Button
                    key={template.kind}
                    variant={active.kind === template.kind ? "secondary" : "ghost"}
                    size="sm"
                    shape="capsule"
                    title={template.description}
                    onClick={() =>
                      updateDiagram(active.id, {
                        kind: template.kind,
                        source: template.source,
                      })
                    }
                  >
                    {template.label}
                  </Button>
                ))}
              </div>

              <div className="grid min-h-0 flex-1 grid-rows-2 gap-0 border-t border-[color:var(--color-border)] lg:grid-cols-2 lg:grid-rows-1">
                <textarea
                  value={active.source}
                  onChange={(event) =>
                    updateDiagram(active.id, { source: event.currentTarget.value })
                  }
                  spellCheck={false}
                  aria-label={t("workspace:diagramStudio_sourceLabel")}
                  className="min-h-0 resize-none border-[color:var(--color-border)] bg-transparent p-4 font-mono text-ui-sm leading-relaxed text-foreground outline-none lg:border-r"
                />
                <div className="min-h-0 overflow-auto bg-[var(--color-background-surface-secondary)]">
                  <MermaidPreview source={active.source} onRendered={setRenderedSvg} />
                </div>
              </div>
            </>
          ) : (
            <Empty className="min-h-0 flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <AddPlusIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("workspace:diagramStudio_empty")}</EmptyTitle>
                <EmptyDescription>{t("workspace:diagramStudio_emptyDescription")}</EmptyDescription>
              </EmptyHeader>
              <Button variant="subtle" size="sm" onClick={() => createDiagram()}>
                <AddPlusIcon className="size-3.5" aria-hidden="true" />
                {t("workspace:diagramStudio_new")}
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
            <AlertDialogTitle>{t("workspace:diagramStudio_deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workspace:diagramStudio_deleteDescription", {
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
                const diagram = pendingDelete;
                deleteDiagram(diagram.id);
                setPendingDelete(null);
                showUndoToast(`diagram-delete:${diagram.id}`, {
                  message: t("workspace:diagramStudio_deleted"),
                  onUndo: () => {
                    restoreDiagram(diagram);
                    return true;
                  },
                });
              }}
            >
              {t("workspace:diagramStudio_delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </LibrarySurface>
  );
}
