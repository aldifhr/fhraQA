import { ApprovalRequestId, ThreadId, TurnId, type UserInputQuestion } from "@fhra/contracts";
import { cleanup } from "vitest-browser-react";
import { page } from "vitest/browser";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

import { useStore } from "~/store";
import { makeActivity, makeState, makeThread } from "~/storeTestFixtures";
import type { Thread } from "~/types";
import { resetRetainedThreadDetailSubscriptionsForTests } from "~/threadDetailSubscriptionRetention";

const harness = vi.hoisted(() => ({ respond: vi.fn(async () => undefined) }));
vi.mock("./respondToThreadUserInput", () => ({
  respondToThreadUserInput: harness.respond,
}));

import { ThreadDecisionCard } from "./ThreadDecisionCard";

const threadId = ThreadId.makeUnsafe("thread-decision-thread");
const requestId = ApprovalRequestId.makeUnsafe("thread-decision-request");

type ActivityPayload = Thread["activities"][number]["payload"];

function threadWith(questions: ReadonlyArray<UserInputQuestion>): Thread {
  return makeThread({
    id: threadId,
    hasPendingUserInput: true,
    session: {
      provider: "codex",
      status: "running",
      orchestrationStatus: "running",
      createdAt: "2026-10-06T19:53:00.000Z",
      updatedAt: "2026-10-06T19:53:00.000Z",
    },
    latestTurn: {
      turnId: TurnId.makeUnsafe("turn-thread-decision"),
      state: "running",
      requestedAt: "2026-10-06T19:53:00.000Z",
      startedAt: "2026-10-06T19:53:00.000Z",
      completedAt: null,
      assistantMessageId: null,
    },
    activities: [
      makeActivity({
        id: "thread-decision-requested",
        kind: "user-input.requested",
        createdAt: "2026-10-06T19:53:00.000Z",
        sequence: 1,
        payload: { requestId, questions } as ActivityPayload,
      }),
    ],
  });
}

beforeEach(() => {
  harness.respond.mockReset();
  harness.respond.mockResolvedValue(undefined);
  resetRetainedThreadDetailSubscriptionsForTests();
  useStore.setState(
    makeState(
      threadWith([
        {
          id: "scope",
          header: "Scope",
          question: "What should the plan target first?",
          options: [{ label: "Orchestration-first", description: "Focus on orchestration" }],
        },
      ]),
    ),
  );
});

afterEach(async () => {
  await cleanup();
  useStore.setState(useStore.getInitialState(), true);
  resetRetainedThreadDetailSubscriptionsForTests();
  vi.clearAllMocks();
});

describe("ThreadDecisionCard", () => {
  it("answers a single question with one click", async () => {
    const screen = await render(<ThreadDecisionCard threadId={threadId} />);
    try {
      await expect
        .element(page.getByText("What should the plan target first?", { exact: true }))
        .toBeInTheDocument();
      expect(harness.respond).not.toHaveBeenCalled();
      await page.getByRole("button", { name: /Orchestration-first/ }).click();
      await expect.poll(() => harness.respond.mock.calls.length).toBe(1);
      expect(harness.respond).toHaveBeenCalledWith({
        threadId,
        requestId,
        answers: { scope: "Orchestration-first" },
        lifecycleGeneration: undefined,
      });
    } finally {
      await screen.unmount();
    }
  });

  it("steps through several asks and sends them together", async () => {
    useStore.setState(
      makeState(
        threadWith([
          {
            id: "scope",
            header: "Scope",
            question: "What should the plan target first?",
            options: [{ label: "Orchestration-first", description: "Focus on orchestration" }],
          },
          {
            id: "compat",
            header: "Compat",
            question: "How strict should compatibility be?",
            options: [{ label: "Keep current envelope", description: "Preserve the wire format" }],
          },
        ]),
      ),
    );
    const screen = await render(<ThreadDecisionCard threadId={threadId} />);
    try {
      await page.getByRole("button", { name: /Orchestration-first/ }).click();
      await expect
        .element(page.getByText("How strict should compatibility be?", { exact: true }))
        .toBeInTheDocument();
      expect(harness.respond).not.toHaveBeenCalled();
      await page.getByRole("button", { name: /Keep current envelope/ }).click();
      await expect.poll(() => harness.respond.mock.calls.length).toBe(1);
      expect(harness.respond).toHaveBeenCalledWith({
        threadId,
        requestId,
        answers: { scope: "Orchestration-first", compat: "Keep current envelope" },
        lifecycleGeneration: undefined,
      });
    } finally {
      await screen.unmount();
    }
  });

  it("submits a typed answer", async () => {
    const screen = await render(<ThreadDecisionCard threadId={threadId} />);
    try {
      const box = page.getByRole("textbox", {
        name: /Answer: What should the plan target first\?/,
      });
      await box.fill("Ship Beta first");
      await page.getByRole("button", { name: "Send answer" }).click();
      await expect.poll(() => harness.respond.mock.calls.length).toBe(1);
      expect(harness.respond).toHaveBeenCalledWith(
        expect.objectContaining({ answers: { scope: "Ship Beta first" } }),
      );
    } finally {
      await screen.unmount();
    }
  });
});
