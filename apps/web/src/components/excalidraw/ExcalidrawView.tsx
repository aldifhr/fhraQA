// FILE: ExcalidrawView.tsx
// Purpose: The `/excalidraw` route: a drawing list beside a full Excalidraw canvas, with
//          autosave of each drawing on this device.
// Layer: Excalidraw UI route surface
// Exports: ExcalidrawView

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useTranslation } from "~/i18n";
import { AddPlusIcon, TrashCanIcon } from "~/lib/icons";
import { showUndoToast } from "~/lib/threadUndoToast";
import { cn } from "~/lib/utils";
import { filterDrawDocuments, type DrawDocument, type DrawScene } from "~/excalidraw.logic";
import { useExcalidrawStore } from "~/excalidrawStore";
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

const ExcalidrawCanvas = lazy(() => import("./ExcalidrawCanvas"));

const SAVE_DEBOUNCE_MS = 500;

export function ExcalidrawView() {
  const { t } = useTranslation();
  const drawings = useExcalidrawStore((state) => state.drawings);
  const activeDrawingId = useExcalidrawStore((state) => state.activeDrawingId);
  const createDrawing = useExcalidrawStore((state) => state.createDrawing);
  const renameDrawing = useExcalidrawStore((state) => state.renameDrawing);
  const deleteDrawing = useExcalidrawStore((state) => state.deleteDrawing);
  const saveScene = useExcalidrawStore((state) => state.saveScene);
  const restoreDrawing = useExcalidrawStore((state) => state.restoreDrawing);
  const setActiveDrawing = useExcalidrawStore((state) => state.setActiveDrawing);
  const [query, setQuery] = useState("");
  const [pendingDelete, setPendingDelete] = useState<DrawDocument | null>(null);

  // Scene edits land in the store on a short debounce; switching drawings flushes first so
  // the last strokes always belong to the drawing that was being edited.
  const pendingScene = useRef<{ id: string; scene: DrawScene } | null>(null);
  const saveTimer = useRef<number | null>(null);
  const flush = useCallback(() => {
    if (saveTimer.current !== null) {
      window.clearTimeout(saveTimer.current);
      saveTimer.current = null;
    }
    const pending = pendingScene.current;
    pendingScene.current = null;
    if (pending) saveScene(pending.id, pending.scene);
  }, [saveScene]);
  useEffect(() => flush, [flush]);

  const handleSceneChange = useCallback(
    (id: string, scene: DrawScene) => {
      pendingScene.current = { id, scene };
      if (saveTimer.current !== null) window.clearTimeout(saveTimer.current);
      saveTimer.current = window.setTimeout(flush, SAVE_DEBOUNCE_MS);
    },
    [flush],
  );

  const filtered = useMemo(() => filterDrawDocuments(drawings, query), [drawings, query]);
  const active = drawings.find((drawing) => drawing.id === activeDrawingId) ?? null;

  const selectDrawing = (id: string) => {
    if (id === activeDrawingId) return;
    flush();
    setActiveDrawing(id);
  };

  const create = () => {
    flush();
    setQuery("");
    createDrawing();
  };

  return (
    <LibrarySurface path="/excalidraw">
      <div className="flex min-h-0 flex-1">
        <aside className="flex w-60 shrink-0 flex-col border-r border-[color:var(--color-border)] sm:w-72">
          <div className="flex items-center justify-between gap-2 px-4 pt-5 pb-3">
            <div className="min-w-0">
              <h1 className="truncate text-ui-lg font-semibold text-foreground">
                {t("workspace:excalidraw_title")}
              </h1>
              <p className="text-ui-xs text-muted-foreground">
                {t("workspace:excalidraw_count", { value0: drawings.length })}
              </p>
            </div>
            <Button
              variant="subtle"
              size="icon-sm"
              shape="capsule"
              aria-label={t("workspace:excalidraw_new")}
              onClick={create}
            >
              <AddPlusIcon className="size-4" aria-hidden="true" />
            </Button>
          </div>
          <div className="px-3 pb-3">
            <SearchInput
              value={query}
              onChange={(event) => setQuery(event.currentTarget.value)}
              placeholder={t("workspace:excalidraw_searchPlaceholder")}
              aria-label={t("workspace:excalidraw_searchPlaceholder")}
            />
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-2 pb-3">
            {filtered.length === 0 ? (
              <p className="px-2 py-6 text-ui-sm text-muted-foreground">
                {drawings.length === 0
                  ? t("workspace:excalidraw_empty")
                  : t("workspace:apps_noResults")}
              </p>
            ) : (
              <ul className="flex flex-col gap-0.5">
                {filtered.map((drawing) => (
                  <li key={drawing.id}>
                    <button
                      type="button"
                      onClick={() => selectDrawing(drawing.id)}
                      aria-current={drawing.id === active?.id ? "true" : undefined}
                      className={cn(
                        "flex w-full flex-col gap-1 rounded-lg px-2.5 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-[color:var(--color-border-focus)]",
                        drawing.id === active?.id
                          ? "bg-[var(--color-background-button-secondary)]"
                          : "hover:bg-[var(--color-background-button-secondary-hover)]",
                      )}
                    >
                      <span className="truncate text-ui font-medium text-foreground">
                        {drawing.name}
                      </span>
                      <span className="text-ui-xs text-muted-foreground">
                        {new Date(drawing.updatedAt).toLocaleString()}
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
                  key={active.id}
                  defaultValue={active.name}
                  onBlur={(event) => renameDrawing(active.id, event.currentTarget.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") event.currentTarget.blur();
                  }}
                  aria-label={t("workspace:excalidraw_namePlaceholder")}
                  placeholder={t("workspace:excalidraw_namePlaceholder")}
                  className="min-w-0 flex-1 bg-transparent text-xl font-semibold tracking-tight text-foreground outline-none placeholder:text-muted-foreground"
                />
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={t("workspace:excalidraw_delete")}
                  onClick={() => setPendingDelete(active)}
                >
                  <TrashCanIcon className="size-4" aria-hidden="true" />
                </Button>
              </div>
              <div className="relative min-h-0 flex-1 border-t border-[color:var(--color-border)]">
                <Suspense
                  fallback={
                    <p className="p-6 text-ui-sm text-muted-foreground">
                      {t("workspace:excalidraw_loading")}
                    </p>
                  }
                >
                  <ExcalidrawCanvas
                    key={active.id}
                    initialScene={{
                      elements: active.elements,
                      appState: active.appState,
                      files: active.files,
                    }}
                    onChange={(scene) => handleSceneChange(active.id, scene)}
                  />
                </Suspense>
              </div>
            </>
          ) : (
            <Empty className="min-h-0 flex-1">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <AddPlusIcon aria-hidden="true" />
                </EmptyMedia>
                <EmptyTitle>{t("workspace:excalidraw_empty")}</EmptyTitle>
                <EmptyDescription>{t("workspace:excalidraw_emptyDescription")}</EmptyDescription>
              </EmptyHeader>
              <Button variant="subtle" size="sm" onClick={create}>
                <AddPlusIcon className="size-3.5" aria-hidden="true" />
                {t("workspace:excalidraw_new")}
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
            <AlertDialogTitle>{t("workspace:excalidraw_deleteTitle")}</AlertDialogTitle>
            <AlertDialogDescription>
              {t("workspace:excalidraw_deleteDescription", {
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
                const drawing = pendingDelete;
                flush();
                deleteDrawing(drawing.id);
                setPendingDelete(null);
                showUndoToast(`excalidraw-delete:${drawing.id}`, {
                  message: t("workspace:excalidraw_deleted"),
                  onUndo: () => {
                    restoreDrawing(drawing);
                    return true;
                  },
                });
              }}
            >
              {t("workspace:excalidraw_delete")}
            </Button>
          </AlertDialogFooter>
        </AlertDialogPopup>
      </AlertDialog>
    </LibrarySurface>
  );
}
