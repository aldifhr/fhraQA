// FILE: threadDecision.logic.ts
// Purpose: Pure step rule for the thread decision card: given a request's draft
//          answers, either every question has one and the answers are ready to
//          submit, or the card moves to the next unanswered question.
// Layer: Web chat decision logic
// Exports: advanceThreadDecision

import type { ProviderUserInputAnswers, UserInputQuestion } from "@fhra/contracts";

import {
  buildPendingUserInputAnswers,
  nextUnansweredQuestionIndex,
  type PendingUserInputDraftAnswer,
} from "../../pendingUserInput";

export type ThreadDecisionStep =
  | { readonly kind: "submit"; readonly answers: ProviderUserInputAnswers }
  | { readonly kind: "advance"; readonly index: number }
  | { readonly kind: "wait" };

/**
 * The Threadbear-shaped rule for the card: answering the last open question sends
 * everything at once; any other answer only moves the card on.
 */
export function advanceThreadDecision(
  questions: ReadonlyArray<UserInputQuestion>,
  answers: Record<string, PendingUserInputDraftAnswer>,
  currentIndex: number,
): ThreadDecisionStep {
  const complete = buildPendingUserInputAnswers(questions, answers);
  if (complete !== null) return { kind: "submit", answers: complete };
  const index = nextUnansweredQuestionIndex(questions, answers, currentIndex);
  return index === null ? { kind: "wait" } : { kind: "advance", index };
}
