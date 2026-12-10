// FILE: SidebarArchivedSection.tsx
// Purpose: The sidebar's Archived section: archived conversation subtrees grouped by
//          project, with per-row restore and permanent delete.
// Layer: Sidebar UI component
// Exports: SidebarArchivedSection

import type { ThreadId } from "@fhra/contracts";
import { collectSubagentDescendants } from "@fhra/shared/threadHierarchy";
import { useCallback, useMemo, useState } from "react";

import { useTranslation } from "~/i18n";
import { deleteArchivedThreadsFromClient } from "~/lib/archivedThreadDelete";
import { CanvasIcon, FolderIcon, RestoreIcon, Trash2 } from "~/lib/icons";
import { formatRelativeTime } from "~/lib/relativeTime";
import { unarchiveThreadFromClient } from "~/lib/threadArchive";
import { cn } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { hoverRevealHideClassName, hoverRevealShowClassName } from "~/rowHoverReveal";
import { useSidebarArchivedSectionStore } from "~/sidebarArchivedSectionStore";
import {
  SIDEBAR_HEADER_ROW_CLASS_NAME,
  SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME,
} from "~/sidebarRowStyles";
import { useStore } from "~/store";
import { createThreadShellsSelector } from "~/storeSelectors";

import { SidebarIconButton } from "./SidebarIconButton";
import { ProjectSidebarIcon } from "./ProjectSidebarIcon";
import { SidebarProjectRowContent } from "./SidebarProjectRowContent";
import { SidebarCollapsibleSection } from "./SidebarListSection";
import { toastManager } from "./ui/toast";

type ArchivedSortableThread = {
  id: string;
  archivedAt?: string | null | undefined;
  updatedAt?: string | null | undefined;
  createdAt: string;
};

function compareArchivedThreads(left: ArchivedSortableThread, right: ArchivedSortableThread) {
  const leftKey = left.archivedAt ?? left.updatedAt ?? left.createdAt;
  const rightKey = right.archivedAt ?? right.updatedAt ?? right.createdAt;
  return rightKey.localeCompare(leftKey) || right.id.localeCompare(left.id);
}

export function SidebarArchivedSection({
  canvasThreadIds,
}: {
  /** Threads bound to a design canvas, so their archived rows can say so. */
  canvasThreadIds?: ReadonlySet<ThreadId>;
}) {
  const { t, formatLocale } = useTranslation();

  const expanded = useSidebarArchivedSectionStore((state) => state.expanded);
  const toggle = useSidebarArchivedSectionStore((state) => state.toggle);

  const removeDeletedThreadFromClientState = useStore(
    (store) => store.removeDeletedThreadFromClientState,
  );
  const threadShells = useStore(useMemo(() => createThreadShellsSelector(), []));
  const projects = useStore((store) => store.projects);

  // Represent each archived subtree once. Normally that is a top-level thread;
  // a child whose parent is still active/missing is also a root and must remain
  // visible so legacy retention state can be recovered.
  const archivedGroups = useMemo(() => {
    const archivedThreadIds = new Set(
      threadShells.filter((thread) => thread.archivedAt != null).map((thread) => thread.id),
    );
    const archivedThreads = threadShells.filter((thread) => {
      if (thread.archivedAt == null) return false;
      const parentThreadId = thread.parentThreadId ?? null;
      return parentThreadId === null || !archivedThreadIds.has(parentThreadId);
    });
    const knownProjectIds = new Set(projects.map((project) => project.id));
    const groups: Array<{
      project: (typeof projects)[number] | null;
      threads: typeof archivedThreads;
    }> = projects.map((project) => ({
      project,
      threads: archivedThreads
        .filter((thread) => thread.projectId === project.id)
        .toSorted(compareArchivedThreads),
    }));
    const orphanedThreads = archivedThreads
      .filter((thread) => !knownProjectIds.has(thread.projectId))
      .toSorted(compareArchivedThreads);
    if (orphanedThreads.length > 0) {
      groups.push({ project: null, threads: orphanedThreads });
    }
    return groups.filter((group) => group.threads.length > 0);
  }, [projects, threadShells]);

  const archivedThreadCount = archivedGroups.reduce(
    (count, group) => count + group.threads.length,
    0,
  );

  const [pendingThreadIds, setPendingThreadIds] = useState<ReadonlySet<ThreadId>>(() => new Set());
  const setThreadPending = useCallback((threadId: ThreadId, pending: boolean) => {
    setPendingThreadIds((prev) => {
      const next = new Set(prev);
      if (pending) next.add(threadId);
      else next.delete(threadId);
      return next;
    });
  }, []);

  const unarchiveThread = useCallback(
    async (threadId: ThreadId) => {
      const api = readNativeApi();
      if (!api) return;
      setThreadPending(threadId, true);
      try {
        await unarchiveThreadFromClient(api.orchestration, threadId);
        toastManager.add({
          type: "success",
          title: t("settings:archived_threadRestored"),
          description: t("settings:theThreadHasBeenMovedBackToTheSidebar"),
        });
      } catch (error) {
        toastManager.add({
          type: "error",
          title: t("settings:archived_couldNotRestore"),
          description:
            error instanceof Error ? error.message : t("settings:toast_unableToRestoreThread"),
        });
      } finally {
        setThreadPending(threadId, false);
      }
    },
    [setThreadPending, t],
  );

  // Subagent threads are hidden from this list and unreachable without their
  // parent, so deleting the parent removes the whole subtree. Children go
  // first so a mid-flight failure cannot strand them without a parent entry.
  const collectSubtreeDeletionOrder = useCallback(
    (threadId: ThreadId): ThreadId[] => [
      ...collectSubagentDescendants(threadShells, threadId)
        .map((thread) => thread.id)
        .toReversed(),
      threadId,
    ],
    [threadShells],
  );

  const deleteArchivedThread = useCallback(
    async (threadId: ThreadId, threadTitle: string) => {
      const api = readNativeApi();
      if (!api) return;
      const confirmed = await api.dialogs.confirm(
        t("settings:permanentlyDeleteThisWillRemoveTheThreadAndIts", { value0: threadTitle }),
      );
      if (!confirmed) return;
      setThreadPending(threadId, true);
      try {
        await deleteArchivedThreadsFromClient({
          api: api.orchestration,
          threadIds: collectSubtreeDeletionOrder(threadId),
          removeDeletedThreadFromClientState,
        });
        toastManager.add({
          type: "success",
          title: t("settings:archived_threadDeleted"),
          description: t("settings:theArchivedThreadHasBeenPermanentlyRemoved"),
        });
      } catch (error) {
        toastManager.add({
          type: "error",
          title: t("settings:archived_couldNotDelete"),
          description:
            error instanceof Error ? error.message : t("settings:unableToDeleteTheThread"),
        });
      } finally {
        setThreadPending(threadId, false);
      }
    },
    [collectSubtreeDeletionOrder, removeDeletedThreadFromClientState, setThreadPending, t],
  );

  if (archivedThreadCount === 0) return null;

  const unknownProjectLabel = t("workspace:list_unknownProject");

  return (
    <SidebarCollapsibleSection
      label={t("workspace:archivedSectionLabel", { value0: archivedThreadCount })}
      labelClassName="normal-case tracking-normal"
      open={expanded}
      onToggle={toggle}
    >
      {archivedGroups.map(({ project, threads }) => (
        <div key={project?.id ?? "unknown-project"}>
          <div
            className={cn(
              SIDEBAR_HEADER_ROW_CLASS_NAME,
              "cursor-default text-ui font-normal text-foreground",
            )}
            title={project?.name ?? unknownProjectLabel}
          >
            {project ? (
              <SidebarProjectRowContent
                icon={
                  <ProjectSidebarIcon
                    cwd={project.cwd}
                    expanded={true}
                    appearance={project.appearance}
                  />
                }
                label={project.name}
              />
            ) : (
              <>
                <FolderIcon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                <span className="min-w-0 truncate">{unknownProjectLabel}</span>
              </>
            )}
          </div>
          {threads.map((thread) => {
            const pending = pendingThreadIds.has(thread.id);
            return (
              <div key={thread.id} className="group/thread-row relative flex items-center">
                <div
                  className={cn(
                    SIDEBAR_HEADER_ROW_CLASS_NAME,
                    "pe-14 ps-8 cursor-default",
                  )}
                >
                  <span
                    className={cn("min-w-0 flex-1 truncate", SIDEBAR_ROW_LABEL_TEXT_CLASS_NAME)}
                    title={thread.title}
                  >
                    {thread.title}
                  </span>
                  <span
                    className={cn(
                      "shrink-0 text-ui-xs text-muted-foreground",
                      hoverRevealHideClassName("thread-row"),
                    )}
                  >
                    {formatRelativeTime(
                      thread.archivedAt ?? thread.createdAt,
                      undefined,
                      formatLocale,
                    )}
                  </span>
                  {canvasThreadIds?.has(thread.id) ? (
                    <span
                      title={t("workspace:designCanvas")}
                      aria-label={t("workspace:designCanvas")}
                      className={cn(
                        "shrink-0 text-[var(--color-text-foreground-tertiary)]",
                        hoverRevealHideClassName("thread-row"),
                      )}
                    >
                      <CanvasIcon className="size-3" aria-hidden />
                    </span>
                  ) : null}
                </div>
                <div
                  className={cn(
                    "absolute end-1 flex items-center gap-0.5",
                    hoverRevealShowClassName("thread-row"),
                  )}
                >
                  <SidebarIconButton
                    icon={RestoreIcon}
                    label={t("common:app_restore")}
                    title={t("common:app_restore")}
                    disabled={pending}
                    onClick={() => void unarchiveThread(thread.id)}
                  />
                  <SidebarIconButton
                    icon={Trash2}
                    label={t("computer:detail_delete")}
                    title={t("computer:detail_delete")}
                    disabled={pending}
                    onClick={() => void deleteArchivedThread(thread.id, thread.title)}
                  />
                </div>
              </div>
            );
          })}
        </div>
      ))}
    </SidebarCollapsibleSection>
  );
}
