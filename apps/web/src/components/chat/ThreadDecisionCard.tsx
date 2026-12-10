// FILE: ThreadDecisionCard.tsx
// Purpose: Answer a thread's pending question wherever the thread is listed, Threadbear-style:
//          the ask renders under the thread with one click per answer, and answering the
//          last open question sends the lot.
// Layer: Chat UI (also rendered by the sidebar thread feed)
// Exports: ThreadDecisionCard

import type { ProviderUserInputAnswers, ThreadId, UserInputQuestion } from "@fhra/contracts";
import { pendingRequestInstanceKey } from "@fhra/shared/threadSummary";
import { useEffect, useMemo, useRef, useState } from "react";

import { useTranslation } from "~/i18n";
import { useStore } from "~/store";
import { createThreadSelector } from "~/storeSelectors";
import { retainThreadDetailSubscription } from "~/threadDetailSubscriptionRetention";
import type { Thread } from "~/types";
import type { PendingUserInput } from "../../session-logic";
import { canSessionAnswerPendingRequests, derivePendingUserInputs } from "../../session-logic";
import {
  derivePendingUserInputProgress,
  setPendingUserInputCustomAnswer,
  togglePendingUserInputOptionSelection,
  type PendingUserInputDraftAnswer,
} from "../../pendingUserInput";
import { Button } from "../ui/button";
import { Textarea } from "../ui/textarea";
import { UserInputQuestionForm } from "./UserInputQuestionForm";
import { respondToThreadUserInput } from "./respondToThreadUserInput";
import { advanceThreadDecision } from "./threadDecision.logic";

/**
 * The decisions waiting in one thread. Reads the thread's detail stream (retained
 * for the same reason the Hub approval list retains its workers) and derives the
 * open requests from it, so a settled question disappears without a reload.
 */
export function ThreadDecisionCard({ threadId }: { threadId: ThreadId }) {
  const { t } = useTranslation();
  useEffect(() => retainThreadDetailSubscription(threadId), [threadId]);
  const thread = useStore(useMemo(() => createThreadSelector(threadId), [threadId]));
  if (!thread) return null;
  if (!canSessionAnswerPendingRequests(thread.session)) return null;
  const requests = derivePendingUserInputs(thread.activities, thread.pendingInteractions, {
    authoritativeHasPending: thread.hasPendingUserInput,
    latestTurnId: thread.latestTurn?.turnId,
  });
  if (requests.length === 0) {
    return thread.hasPendingUserInput ? (
      <p className="ps-3 text-ui-sm text-muted-foreground">{t("workspace:loadingQuestion")}</p>
    ) : null;
  }
  return (
    <div className="flex flex-col gap-2 ps-3">
      {requests.map((request) => (
        <ThreadDecisionRequestCard
          key={pendingRequestInstanceKey(request.requestId, request.lifecycleGeneration)}
          thread={thread}
          request={request}
        />
      ))}
    </div>
  );
}

function ThreadDecisionRequestCard({
  thread,
  request,
}: {
  thread: Thread;
  request: PendingUserInput;
}) {
  const { t } = useTranslation();
  const questions: ReadonlyArray<UserInputQuestion> = request.questions;
  const [answers, setAnswers] = useState<Record<string, PendingUserInputDraftAnswer>>({});
  const [questionIndex, setQuestionIndex] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inFlight = useRef(false);

  const progress = derivePendingUserInputProgress(questions, answers, questionIndex);
  const activeQuestion = progress.activeQuestion;

  const submit = (resolved: ProviderUserInputAnswers) => {
    if (inFlight.current) return;
    inFlight.current = true;
    setSubmitting(true);
    setError(null);
    void respondToThreadUserInput({
      threadId: thread.id,
      requestId: request.requestId,
      answers: resolved,
      lifecycleGeneration: request.lifecycleGeneration,
    })
      .catch((cause: unknown) => {
        setError(
          cause instanceof Error ? cause.message : t("chat:theAnswerCouldNotBeSubmittedTryAgain"),
        );
      })
      .finally(() => {
        inFlight.current = false;
        setSubmitting(false);
      });
  };

  const advance = (overrides?: Record<string, PendingUserInputDraftAnswer>): boolean => {
    const nextAnswers = overrides ? { ...answers, ...overrides } : answers;
    if (overrides) setAnswers(nextAnswers);
    const step = advanceThreadDecision(questions, nextAnswers, questionIndex);
    if (step.kind === "submit") {
      submit(step.answers);
      return true;
    }
    if (step.kind === "advance") {
      setQuestionIndex(step.index);
      return true;
    }
    return false;
  };

  if (!activeQuestion) return null;

  return (
    <form
      aria-label={t("workspace:decisionNeeded")}
      onSubmit={(event) => {
        event.preventDefault();
        advance();
      }}
    >
      <UserInputQuestionForm
        questions={questions}
        answers={answers}
        questionIndex={questionIndex}
        submissionVersion={0}
        isResponding={submitting}
        autoAdvance
        keyboardShortcuts="local"
        onToggleOption={(questionId, optionLabel) => {
          const draft = togglePendingUserInputOptionSelection(
            activeQuestion,
            answers[questionId],
            optionLabel,
          );
          setAnswers((current) => ({ ...current, [questionId]: draft }));
          return draft;
        }}
        onAdvance={advance}
        onPrevious={() => setQuestionIndex(Math.max(0, questionIndex - 1))}
      >
        <div className="mt-2 space-y-2">
          <Textarea
            aria-label={t("chat:answer2", { value0: activeQuestion.question })}
            dir="auto"
            value={progress.customAnswer}
            disabled={submitting}
            rows={2}
            placeholder={
              activeQuestion.options.length > 0
                ? t("chat:orTypeYourOwnAnswer")
                : t("chat:typeYourAnswer")
            }
            onChange={(event) => {
              const draft = setPendingUserInputCustomAnswer(
                answers[activeQuestion.id],
                event.target.value,
              );
              setAnswers((current) => ({ ...current, [activeQuestion.id]: draft }));
            }}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) {
                return;
              }
              event.preventDefault();
              advance();
            }}
          />
          {error ? (
            <p role="alert" className="text-ui leading-snug text-destructive">
              {error}
            </p>
          ) : null}
          <div className="flex items-center justify-end gap-2">
            <Button type="submit" size="sm" disabled={submitting || !progress.isComplete}>
              {submitting ? t("chat:submitting") : t("chat:sendAnswer")}
            </Button>
          </div>
        </div>
      </UserInputQuestionForm>
    </form>
  );
}
