// FILE: useActivityThreads.ts
// Purpose: The thread lists the sidebar's Activity view, its unread bell, and the Inbox
//          read, so every surface agrees on which threads count.
// Layer: Web hook over the normalized store
// Exports: useActivityThreads

import { useMemo } from "react";

import { useStore, type AppState } from "../store";
import { createSidebarThreadSummariesSelector, isSidebarThreadVisible } from "../storeSelectors";
import type { SidebarThreadSummary } from "../types";

interface ActivityThreads {
  readonly sidebarThreads: readonly SidebarThreadSummary[];
  readonly displaySidebarThreads: readonly SidebarThreadSummary[];
  /** Activity, its unread bell, and the Inbox read this list, so a badge can never point
   *  at a row the lists are hiding. */
  readonly visibleNonGroupThreads: readonly SidebarThreadSummary[];
  /** Activity keeps snoozed rows accessible in its separate section. */
  readonly activityNonGroupThreads: readonly SidebarThreadSummary[];
}

type ActivityThreadInputs = readonly [
  sidebarThreads: readonly SidebarThreadSummary[],
  hideAutomationRunThreads: boolean,
];

// Shared by every caller, so the sidebar and the Inbox (mounted together) read one set of
// lists: the selector returns the same array for both, and the derivation below runs once
// per change instead of once per caller.
const selectSidebarThreads = createSidebarThreadSummariesSelector();
let lastDerived: {
  readonly inputs: ActivityThreadInputs;
  readonly result: ActivityThreads;
} | null = null;

function deriveActivityThreads(inputs: ActivityThreadInputs): ActivityThreads {
  if (lastDerived && inputs.every((input, index) => input === lastDerived?.inputs[index])) {
    return lastDerived.result;
  }
  const [sidebarThreads, hideAutomationRunThreads] = inputs;
  const displaySidebarThreads = sidebarThreads;
  const result: ActivityThreads = {
    sidebarThreads,
    displaySidebarThreads,
    visibleNonGroupThreads: displaySidebarThreads.filter((thread) =>
      isSidebarThreadVisible(thread, { hideAutomationRunThreads }),
    ),
    activityNonGroupThreads: displaySidebarThreads.filter((thread) =>
      isSidebarThreadVisible(thread, { hideAutomationRunThreads, includeSnoozed: true }),
    ),
  };
  lastDerived = { inputs, result };
  return result;
}

/** Callers pass the automation-run visibility setting they already read. */
export function useActivityThreads({
  hideAutomationRunThreads,
}: {
  readonly hideAutomationRunThreads: boolean;
}): ActivityThreads {
  const sidebarThreads = useStore(selectSidebarThreads);
  return useMemo(
    () => deriveActivityThreads([sidebarThreads, hideAutomationRunThreads]),
    [hideAutomationRunThreads, sidebarThreads],
  );
}
