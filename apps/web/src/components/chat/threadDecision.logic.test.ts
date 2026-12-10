import type { UserInputQuestion } from "@fhra/contracts";
import { describe, expect, it } from "vitest";

import { advanceThreadDecision } from "./threadDecision.logic";

const questions: ReadonlyArray<UserInputQuestion> = [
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
];

describe("advanceThreadDecision", () => {
  it("submits every answer once the last open question is answered", () => {
    expect(
      advanceThreadDecision(
        questions,
        {
          scope: { selectedOptionLabels: ["Orchestration-first"] },
          compat: { selectedOptionLabels: ["Keep current envelope"] },
        },
        1,
      ),
    ).toEqual({
      kind: "submit",
      answers: { scope: "Orchestration-first", compat: "Keep current envelope" },
    });
  });

  it("moves to the next unanswered question while one is open", () => {
    expect(
      advanceThreadDecision(
        questions,
        { scope: { selectedOptionLabels: ["Orchestration-first"] } },
        0,
      ),
    ).toEqual({ kind: "advance", index: 1 });
  });

  it("wraps to an earlier open question instead of submitting a partial answer", () => {
    expect(
      advanceThreadDecision(
        questions,
        { compat: { customAnswer: "Keep the current envelope" } },
        1,
      ),
    ).toEqual({ kind: "advance", index: 0 });
  });

  it("moves on when no draft resolves to an answer yet", () => {
    expect(
      advanceThreadDecision(
        questions,
        { scope: { customAnswer: "   " }, compat: { selectedOptionLabels: [] } },
        0,
      ),
    ).toEqual({ kind: "advance", index: 1 });
  });
});
