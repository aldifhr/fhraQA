import { ProjectId, ThreadId } from "@fhra/contracts";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { useComposerDraftStore, type ComposerThreadDraftState } from "../composerDraftStore";
import { resetComposerDraftStore } from "../composerDraftStoreTestFixtures";
import {
  startContainerChat,
  startFreshChatForActiveSurface,
  type StartContainerChatResult,
} from "./startContainerChat";

function successfulHandler() {
  return vi.fn(async (): Promise<StartContainerChatResult> => ({ ok: true, threadId: null }));
}

describe("startFreshChatForActiveSurface", () => {
  it("starts the home chat handler", async () => {
    const handleNewChat = successfulHandler();

    await startFreshChatForActiveSurface({ handleNewChat });

    expect(handleNewChat).toHaveBeenCalledOnce();
    // Home chat reuses the stored draft thread when one exists (so an in-progress
    // draft survives switching threads) instead of forcing a fresh thread.
    expect(handleNewChat).toHaveBeenCalledWith();
  });
});

describe("startContainerChat", () => {
  beforeEach(() => {
    resetComposerDraftStore();
  });

  it("returns the created thread so callers can attach context deterministically", async () => {
    const projectId = ProjectId.makeUnsafe("project-1");
    const threadId = ThreadId.makeUnsafe("thread-1");
    const handleNewThread = vi.fn(async () => threadId);

    await expect(
      startContainerChat({
        ensureProjectId: async () => projectId,
        handleNewThread,
        fresh: true,
        errorLabel: "failed",
      }),
    ).resolves.toEqual({ ok: true, threadId });

    expect(handleNewThread).toHaveBeenCalledWith(projectId, {
      fresh: true,
      envMode: "local",
      branch: null,
      worktreePath: null,
    });
  });

  it("clears a stored group draft's inherited worktree metadata without overriding its cwd", async () => {
    const projectId = ProjectId.makeUnsafe("group-project");
    const threadId = ThreadId.makeUnsafe("group-thread");
    const handleNewThread = vi.fn(async () => threadId);

    await startContainerChat({
      ensureProjectId: async () => projectId,
      handleNewThread,
      forceLocalWorkspace: true,
      errorLabel: "failed",
    });

    expect(handleNewThread).toHaveBeenCalledWith(projectId, {
      envMode: "local",
      branch: null,
      worktreePath: null,
    });
  });

  it("resolves container thread defaults before minting the thread, then applies them", async () => {
    const projectId = ProjectId.makeUnsafe("group-project");
    const threadId = ThreadId.makeUnsafe("group-thread");
    const order: string[] = [];
    const resolveThreadDefaults = vi.fn(async () => {
      order.push("resolve");
      return { modelSelection: { provider: "codex" as const, model: "gpt-5" } };
    });
    const handleNewThread = vi.fn(async () => {
      order.push("create");
      return threadId;
    });
    const applyThreadDefaults = vi.fn(() => {
      order.push("apply");
    });

    await expect(
      startContainerChat({
        ensureProjectId: async () => projectId,
        handleNewThread,
        forceLocalWorkspace: true,
        resolveThreadDefaults,
        applyThreadDefaults,
        errorLabel: "failed",
      }),
    ).resolves.toEqual({ ok: true, threadId });

    expect(order).toEqual(["resolve", "create", "apply"]);
    expect(applyThreadDefaults).toHaveBeenCalledWith(threadId, {
      modelSelection: { provider: "codex", model: "gpt-5" },
    });
  });

  it("never overwrites a draft that already existed before the thread was minted", async () => {
    const projectId = ProjectId.makeUnsafe("group-project");
    const threadId = ThreadId.makeUnsafe("reused-thread");
    useComposerDraftStore.setState((state) => ({
      draftsByThreadId: {
        ...state.draftsByThreadId,
        [threadId]: {
          prompt: "user typed this",
        } as unknown as ComposerThreadDraftState,
      },
    }));
    const handleNewThread = vi.fn(async () => threadId);
    const applyThreadDefaults = vi.fn();

    await expect(
      startContainerChat({
        ensureProjectId: async () => projectId,
        handleNewThread,
        forceLocalWorkspace: true,
        resolveThreadDefaults: async () => ({
          modelSelection: { provider: "codex" as const, model: "gpt-5" },
        }),
        applyThreadDefaults,
        errorLabel: "failed",
      }),
    ).resolves.toEqual({ ok: true, threadId });

    expect(applyThreadDefaults).not.toHaveBeenCalled();
  });
});
