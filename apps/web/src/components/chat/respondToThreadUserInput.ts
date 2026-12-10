// FILE: respondToThreadUserInput.ts
// Purpose: The one way a surface answers a thread's pending user-input request — the
//          chat's question card and the Inbox decision card both dispatch the same
//          command and refresh the thread the same way, so settling and failure
//          reporting cannot drift between surfaces.
// Layer: Chat command helper
// Exports: respondToThreadUserInput

import type { ApprovalRequestId, ProviderUserInputAnswers, ThreadId } from "@fhra/contracts";
import { describeErrorMessage } from "@fhra/shared/errorMessages";

import { newCommandId } from "~/lib/utils";
import { readNativeApi } from "~/nativeApi";
import { useStore } from "../../store";
import {
  buildThreadSubscribeInput,
  clearThreadDetailResumeCursor,
} from "../../threadDetailResumeCursors";

/**
 * Sends the answers. Resolves once the command was accepted and the thread detail
 * was refreshed, and rejects (after surfacing the failure on the thread) when the
 * dispatch fails. A refresh failure after acceptance does not turn a recorded
 * answer into a submission error.
 */
export async function respondToThreadUserInput(input: {
  threadId: ThreadId;
  requestId: ApprovalRequestId;
  answers: ProviderUserInputAnswers;
  lifecycleGeneration?: string | undefined;
}): Promise<void> {
  const api = readNativeApi();
  if (!api) return;
  const { threadId, requestId, answers, lifecycleGeneration } = input;
  const setThreadError = useStore.getState().setError;
  try {
    await api.orchestration.dispatchCommand({
      type: "thread.user-input.respond",
      commandId: newCommandId(),
      threadId,
      requestId,
      answers,
      ...(lifecycleGeneration !== undefined ? { lifecycleGeneration } : {}),
      createdAt: new Date().toISOString(),
    });
  } catch (err: unknown) {
    setThreadError(
      threadId,
      describeErrorMessage(err, "Could not submit the answer. Your answers are saved."),
    );
    throw err;
  }
  // Refresh identities and settlement after command acceptance; acceptance alone
  // does not mean the provider received the answer.
  clearThreadDetailResumeCursor(threadId);
  await api.orchestration.subscribeThread(buildThreadSubscribeInput(threadId)).catch(() => {
    // The answer was recorded; a missed refresh resolves on the next snapshot.
  });
}
