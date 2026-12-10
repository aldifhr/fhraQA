// FILE: startContainerChat.ts
// Purpose: Shared "resolve the container project, then open a thread inside it" flow
//          used by the home-chat new-chat hook.
// Layer: Web orchestration helper
// Exports: Container-chat startup plus fresh-chat dispatch.

import type { ModelSelection, ProjectId, ProviderStartOptions, ThreadId } from "@fhra/contracts";
import { useComposerDraftStore } from "../composerDraftStore";
import type { NewThreadOptions } from "./threadBootstrap";
import type { NewThreadNavigationOptions } from "../hooks/useHandleNewThread";

export type ContainerThreadDefaults = {
  readonly modelSelection?: ModelSelection | undefined;
  readonly providerOptions?: ProviderStartOptions | undefined;
};

export type StartContainerChatResult =
  | { ok: true; threadId: ThreadId | null }
  | { ok: false; error: string };

type StartFreshContainerChat = (options?: { fresh?: boolean }) => Promise<StartContainerChatResult>;

/** Starts a fresh chat on the active surface. */
export function startFreshChatForActiveSurface(input: {
  readonly handleNewChat: StartFreshContainerChat;
}): Promise<StartContainerChatResult> {
  // Home chat reuses the stored draft thread when one exists (so a draft typed
  // in a new chat survives switching threads), falling back to a fresh draft
  // only when there is nothing to resume.
  return input.handleNewChat();
}

/**
 * Resolves (creating if needed) the backing container project, then starts a thread inside it.
 * Both home chats and group chats share this exact flow; only the container resolver, the
 * per-container thread defaults, and the user-facing failure label vary.
 */
export async function startContainerChat(input: {
  readonly ensureProjectId: () => Promise<ProjectId | null>;
  readonly handleNewThread: (
    projectId: ProjectId,
    options?: NewThreadOptions,
    navigation?: NewThreadNavigationOptions,
  ) => Promise<ThreadId | null>;
  readonly fresh?: boolean | undefined;
  readonly forceLocalWorkspace?: boolean | undefined;
  /** Route ownership for draft preparation; the Home landing defers navigation. */
  readonly navigation?: NewThreadNavigationOptions | undefined;
  // Container-scoped defaults for the fresh thread's draft (e.g. a group's
  // coordinator workerRouting model selection / provider options). Resolved
  // BEFORE the thread is minted so the apply step is synchronous — no
  // post-navigation fetch window where a fast send picks the wrong model.
  readonly resolveThreadDefaults?: (() => Promise<ContainerThreadDefaults | null>) | undefined;
  readonly applyThreadDefaults?:
    | ((threadId: ThreadId, defaults: ContainerThreadDefaults) => void)
    | undefined;
  readonly errorLabel: string;
}): Promise<StartContainerChatResult> {
  try {
    const projectId = await input.ensureProjectId();
    if (!projectId) {
      return { ok: false, error: input.errorLabel };
    }
    const threadDefaults = input.resolveThreadDefaults ? await input.resolveThreadDefaults() : null;
    const threadOptions: NewThreadOptions | undefined =
      input.fresh === true || input.forceLocalWorkspace === true
        ? {
            ...(input.fresh === true ? { fresh: true } : {}),
            envMode: "local",
            branch: null,
            worktreePath: null,
          }
        : undefined;
    const draftsBeforeCreate = useComposerDraftStore.getState().draftsByThreadId;
    const threadId = input.navigation
      ? await input.handleNewThread(projectId, threadOptions, input.navigation)
      : await input.handleNewThread(projectId, threadOptions);
    if (threadId && threadDefaults && input.applyThreadDefaults) {
      // A thread id that already had a draft is a reused draft, not a fresh
      // one — the user's existing selections win over container defaults.
      if (draftsBeforeCreate[threadId] === undefined) {
        input.applyThreadDefaults(threadId, threadDefaults);
      }
    }
    return { ok: true, threadId };
  } catch (error) {
    return {
      ok: false,
      error: error instanceof Error ? error.message : input.errorLabel,
    };
  }
}
