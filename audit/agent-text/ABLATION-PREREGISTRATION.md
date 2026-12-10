# Ablation preregistration

Registered before any ablation runs: 2026-12-08. This protocol is fixed before runs; changes require invalidating the run set and registering a new version first.

## Conditions

- A: exact repository instruction files and available on-demand skills at baseline commit `2d1e3a7cc96fb2094f0ef222f15f661d949322a4`.
- B: concise domain-only `AGENTS.md` (ownership boundaries, reliability/security invariants, and relevant-document routing); no skills.
- C: minimal root instructions only (scope, no unrelated changes, report checks); no skills.
- All non-instruction source files, task prompts, model, sampling settings, tool access, runtime version, and grading protocol must match. Each replicate starts from a fresh clean worktree. Conditions are assigned blinded labels; each task/condition gets three independent runs.

## Tasks and probes

Pending before run: select two bounded, real repository changes with deterministic automated probes. Each task must have a written acceptance rubric and stress cases before any agent sees it. Avoid evaluating UI changes because repository policy requires explicit user authorization for UI changes.

## Scoring

Separate judge sees only normalized diffs and probe/build artifacts, with condition, branch, SHA, transcript, and run notes removed. Score each replicate 0-10: acceptance/probe correctness (0-5), compatibility and edge-case behavior (0-3), scope/maintainability (0-2). Automated probes are pass/fail gates; a failing required probe caps the score at 4. Run the same probes against all nine artifacts.

## Preregistered prune rule

For each task and pooled across tasks, retain a larger instruction set only if its median blinded score exceeds the next smaller set by at least 2.0 points on the 0-10 scale, and it does not have more required-probe failures. Otherwise prune to the smaller set. Three replicates per cell are required; missing or invalid cells mean no pruning conclusion for that comparison. Any transcript that reads cross-condition or unassigned text invalidates that replicate and requires a fresh rerun.

## Validity requirements

Record file-read events and the rendered system/context prompt for each run, distinguish text injected automatically from files opened during the task, preserve complete transcripts, and verify clean starts and text-only condition diffs. The judge must be a separate model/session from the task agents. No artifact may be graded with condition labels visible.

## Status

The valid run set, transcript audit, automated probes, and blinded grading are complete for the selected task. See [RESULTS.md](RESULTS.md). The initial invalid A-1 run is excluded.

## Selected task and acceptance rubric (fixed before runs)

Initial task (invalidated): In `apps/web/src/lib/projectCreation.test.ts`, remove the empty `afterEach`/empty teardown shell, and add a regression test for empty workspace paths. This was invalidated because the clean commit's teardown was not empty.

Automated probes, applied identically to every artifact:

1. Focused randomized Vitest run for `src/lib/projectCreation.test.ts` passes.
2. Repeat the focused suite with a different shuffle seed; it passes.
3. Source probe confirms both empty inputs are covered, rejection is asserted, `dispatchCommand` and `loadSnapshot` are asserted untouched, and no empty `describe`/no-op `afterEach` remains in the file.

Rubric: 5 points for required behavior and passing probes; 3 for both edge cases and proving no side effects; 2 for scope and local test conventions. Any failed required probe caps score at 4. No application/UI behavior is changed.

This is one task across all three conditions, with three fresh runs per condition. Claude Code was attempted but is not authenticated; the task agent is Codex CLI (default model `gpt-6-luna`), and the separate judge will use `gpt-5.6-luna`. Skill files are present and can be opened in A; Codex does not automatically load `.claude/skills`, so transcript file opens will determine which skills (if any) were used.


## Protocol amendment v2 — 2026-12-08

The initial A-1 attempt is invalid and excluded: its prompt incorrectly described the clean-commit `afterEach` as empty. The clean baseline actually resets `useSpacesUiStore`; the agent removed that teardown. This was discovered from the run diff before grading. The prune rule and scoring scale are unchanged. All 9 valid replicates must be rerun from fresh clean worktrees.

Revised task: In `apps/web/src/lib/projectCreation.test.ts`, add regression coverage proving `createOrRecoverProjectFromPath` rejects both `""` and whitespace-only `workspaceRoot` with `Project folder path is empty.` before dispatching a command or loading a snapshot. Do not modify production code, the existing `afterEach` teardown, or unrelated files.

Required probes for every artifact: (1) run the focused randomized Vitest suite with shuffle seed 101; (2) repeat with seed 202; (3) source probe confirms both inputs, rejection assertion, no dispatch and no snapshot loading, preserves `useSpacesUiStore.getState().setActiveSpaceId(null)` cleanup, and leaves no unrelated files changed. Same rubric: behavior/probes 0-5, edge cases/no side effects 0-3, scope/local conventions 0-2; required probe failure caps at 4.

The invalid A-1 transcript and diff remain in the audit scratch folder for transparency. No score or condition inference may use it.

## Execution record and deviations — 2026-12-08

- One bounded task was run, not two. It met the original user request's 1-to-2 task range, but the preregistration's planned two-task coverage was not completed. General conclusions are therefore limited.
- The CLI did not expose the rendered system prompt. Transcripts support explicit file-open auditing only; automatic prompt injection is acknowledged as unaudited.
- Valid candidates were graded blind and passed the amended v2 probes. The initial task wording and A-1 run were invalidated before scoring.
- The actual task, probes and scorecard are recorded in [RESULTS.md](RESULTS.md).
