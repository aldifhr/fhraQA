// FILE: EmptyLandingDesk.tsx
// Purpose: Open Home as a desk rather than a hero: a quiet masthead over the day's work,
//          the question, then one sheet holding what needs the user beside today's tallies
//          and the checkout's uncommitted files. Home is a summary, so it offers no composer.
// Layer: Chat presentation
// Depends on: the overview list and rail, the greeting, the shared button and icon set, and
//             the chat locale.
//
// One sheet, two columns: the work leads on the left, and the day leans in a narrow rail on
// the right. Below the sheet's breakpoint the rail drops under the list, separated by the same
// hairline.

import type { ProjectId, ThreadId } from "@fhra/contracts";

import { useTranslation } from "~/i18n";
import { ArrowRightIcon, CheckIcon, ClockIcon, PlusIcon, SearchIcon } from "~/lib/icons";
import { cn } from "~/lib/utils";
import type { SidebarThreadSummary } from "~/types";

import { EmptyLandingGreeting } from "./EmptyLandingGreeting";
import { EmptyLandingOverview } from "./EmptyLandingOverview";
import { type LandingOverviewCounts } from "./emptyLandingOverview.logic";
import { LandingRail, LandingRailSection, LandingRailStat } from "./LandingRail";
import { Button } from "../ui/button";

/** The rail's tallies, in the order the states resolve: a decision, live work, then background. */
const TODAY_STATS = [
  {
    key: "waiting",
    labelKey: "chat:emptyLandingOverview_waitingForYou",
    ink: "text-warning",
  },
  { key: "running", labelKey: "chat:emptyLandingOverview_running", ink: "text-info" },
  {
    key: "background",
    labelKey: "chat:emptyLandingOverview_inBackground",
    ink: "text-muted-foreground",
  },
] as const;

export function EmptyLandingDesk({
  attention = [],
  threads,
  chats,
  counts,
  projectNameById,
  changes,
  onOpenThread,
  onNewChat,
  qaMode = false,
  onOpenInbox,
  onOpenAutomations,
}: {
  /** Rows that want the user, are running, or work in the background, most urgent first. */
  attention?: readonly SidebarThreadSummary[];
  /** Project threads, most recent activity first. */
  threads: readonly SidebarThreadSummary[];
  /** Recent home chats, most recent activity first. */
  chats: readonly SidebarThreadSummary[];
  /** Every entry's state, so the rail stays right while the lists stay short. */
  counts: LandingOverviewCounts;
  /** Names only real projects: a home chat carries no project name. */
  projectNameById: ReadonlyMap<ProjectId, string>;
  /** The last work's uncommitted files, when its checkout has any. */
  changes: { readonly fileCount: number; readonly projectName: string } | null;
  onOpenThread: (threadId: ThreadId) => void;
  onNewChat: () => void;
  qaMode?: boolean;
  onOpenInbox?: () => void;
  onOpenAutomations?: () => void;
}) {
  const { t } = useTranslation();
  const changedFileCount = changes?.fileCount ?? 0;

  return (
    // Home's width is the pane's own, measured here: a project page measures its own sheet.
    <div
      className={cn(
        "@container/landing flex w-full flex-col gap-5",
        qaMode && "mx-auto max-w-4xl py-8",
      )}
    >
      {qaMode ? (
        <section className="overflow-hidden rounded-xl border border-border/70 bg-card shadow-sm">
          <div className="border-b border-border/60 bg-muted/15 px-5 py-6 sm:px-8 sm:py-8">
            <p className="mb-2 text-ui-xs font-medium uppercase tracking-[0.14em] text-primary">
              FhraQA <span aria-hidden="true">/</span> QA workspace
            </p>
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="font-display text-[30px] font-normal leading-tight tracking-[-0.02em] text-foreground sm:text-[38px]">
                  What should we test?
                </h2>
                <p className="mt-2 text-ui-sm leading-relaxed text-muted-foreground">
                  Explore a live app, review findings, and save verified flows as regression tests.
                </p>
              </div>
              <Button size="sm" className="shrink-0" onClick={onNewChat}>
                <PlusIcon />
                Start testing
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-1 divide-y divide-border/60 sm:grid-cols-2 sm:divide-x sm:divide-y-0">
            <button
              type="button"
              onClick={onNewChat}
              className="group flex min-h-32 items-start gap-4 p-5 text-left transition-colors hover:bg-muted/35 sm:p-6"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <SearchIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">Explore your app</span>
                <span className="mt-1 block text-ui-xs leading-relaxed text-muted-foreground">
                  Describe a flow or give the agent a URL to investigate.
                </span>
              </span>
              <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onOpenInbox}
              className="group flex min-h-32 items-start gap-4 p-5 text-left transition-colors hover:bg-muted/35 sm:p-6"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-warning/10 text-warning">
                <CheckIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">Review findings</span>
                <span className="mt-1 block text-ui-xs leading-relaxed text-muted-foreground">
                  Triage reported issues and inspect evidence from recent work.
                </span>
              </span>
              <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onOpenAutomations}
              className="group flex min-h-32 items-start gap-4 p-5 text-left transition-colors hover:bg-muted/35 sm:p-6"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-info/10 text-info">
                <CheckIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">Save regression tests</span>
                <span className="mt-1 block text-ui-xs leading-relaxed text-muted-foreground">
                  Keep a verified workflow ready to run again.
                </span>
              </span>
              <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
            <button
              type="button"
              onClick={onOpenAutomations}
              className="group flex min-h-32 items-start gap-4 p-5 text-left transition-colors hover:bg-muted/35 sm:p-6"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-success/10 text-success">
                <ClockIcon className="size-5" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-medium text-foreground">Run checks</span>
                <span className="mt-1 block text-ui-xs leading-relaxed text-muted-foreground">
                  Open automated runs and schedule recurring checks.
                </span>
              </span>
              <ArrowRightIcon className="mt-1 size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
            </button>
          </div>
        </section>
      ) : null}
      {/* The page's own edges, not the sheet's: the masthead, the question and the sheet
          share one column edge, so nothing looks indented from the work below it. */}
      {!qaMode ? (
        <header className="flex min-w-0 items-center justify-between gap-3">
          <EmptyLandingGreeting />
          <Button variant="outline" size="sm" className="shrink-0" onClick={onNewChat}>
            <PlusIcon />
            {t("chat:emptyLandingOverview_newChat")}
          </Button>
        </header>
      ) : null}
      {!qaMode ? (
        <h2
          data-testid="empty-landing-heading"
          className="font-display text-ui-xl leading-tight font-normal tracking-[-0.01em] text-balance text-foreground"
        >
          {t("chat:emptyState_whatToWorkOn")}
        </h2>
      ) : null}
      {!qaMode ? (
        <div
          className={cn(
            "grid grid-cols-1 overflow-hidden rounded-lg border border-border/60 bg-background/50 backdrop-blur-sm",
            "@[38rem]/landing:grid-cols-[minmax(0,1fr)_13.5rem]",
          )}
        >
          <EmptyLandingOverview
            layout="desk"
            attention={attention}
            threads={threads}
            chats={chats}
            counts={counts}
            projectNameById={projectNameById}
            onOpenThread={onOpenThread}
          />
          <LandingRail>
            <LandingRailSection
              id="empty-landing-today"
              label={t("chat:emptyLandingOverview_todayLabel")}
            >
              {TODAY_STATS.map(({ key, labelKey, ink }) => (
                <LandingRailStat key={key} value={counts[key]} label={t(labelKey)} ink={ink} />
              ))}
            </LandingRailSection>
            <LandingRailSection
              id="empty-landing-checkout"
              label={t("chat:emptyLandingOverview_checkoutLabel")}
            >
              <LandingRailStat
                value={changedFileCount}
                label={t("chat:emptyLandingOverview_changedFiles", { count: changedFileCount })}
              />
              {changes ? (
                <p className="truncate text-ui-xs text-muted-foreground/60">
                  {changes.projectName}
                </p>
              ) : null}
            </LandingRailSection>
          </LandingRail>
        </div>
      ) : null}
    </div>
  );
}
