import { ProjectId, ThreadId } from "@fhra/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { AppState } from "../store";
import type { SidebarThreadSummary } from "../types";

const harness = vi.hoisted(() => ({
  state: {} as AppState,
}));

// Exercise the hook's real selectors and derivation without mounting unrelated UI.
vi.mock("react", async () => ({
  ...(await vi.importActual<typeof import("react")>("react")),
  useMemo: <T>(factory: () => T) => factory(),
}));
vi.mock("../store", () => ({
  useStore: (selector: (state: AppState) => unknown) => selector(harness.state),
}));
import { useActivityThreads } from "./useActivityThreads";

function makeThread(
  id: string,
  overrides: Partial<SidebarThreadSummary> = {},
): SidebarThreadSummary {
  return {
    id: ThreadId.makeUnsafe(id),
    projectId: ProjectId.makeUnsafe("project"),
    title: id,
    modelSelection: { provider: "codex", model: "gpt-5" },
    interactionMode: "default",
    branch: null,
    worktreePath: null,
    session: null,
    createdAt: "2026-10-02T10:00:00.000Z",
    latestTurn: null,
    latestUserMessageAt: null,
    hasPendingApprovals: false,
    hasPendingUserInput: false,
    hasActionableProposedPlan: false,
    hasLiveTailWork: false,
    pendingBackgroundWorkCount: 0,
    ...overrides,
  };
}

function setThreads(threads: SidebarThreadSummary[]) {
  harness.state = {
    threadIds: threads.map((thread) => thread.id),
    sidebarThreadSummaryById: Object.fromEntries(threads.map((thread) => [thread.id, thread])),
    projects: [],
  } as unknown as AppState;
}

describe("useActivityThreads snooze visibility", () => {
  it("retains an overdue snoozed pin for its section while excluding it from ordinary lists", () => {
    setThreads([
      makeThread("normal"),
      makeThread("snoozed", { snoozedUntil: "2026-10-01T08:00:00.000Z", isPinned: true }),
    ]);
    const result = useActivityThreads({ hideAutomationRunThreads: true });
    expect(result.activityNonGroupThreads.map((thread) => thread.id)).toEqual([
      "normal",
      "snoozed",
    ]);
    expect(result.visibleNonGroupThreads.map((thread) => thread.id)).toEqual(["normal"]);
    expect(useActivityThreads({ hideAutomationRunThreads: true })).toBe(result);
  });
});
