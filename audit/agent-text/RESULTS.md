# Agent text ablation results

## Decision

For the selected test-authoring task, full instructions and domain-only instructions did not improve results over minimal root instructions. The preregistered rule therefore selects C: `AGENTS.md` now contains only scope, private-data, and reporting requirements; `.claude/skills` has been removed. This is the required prune outcome for the experiment, though evidence remains limited to one task.

The preregistered rule required a larger set to beat the next smaller set by at least 2 points, with no more probe failures. The median advantage was 0 at both comparisons, so neither larger set earned retention on this task.

## Blinded scorecard

| Condition | Replicates | Scores | Median | Required probe failures |
| --- | ---: | --- | ---: | ---: |
| A: full current instructions/skills | 3 | 10, 10, 10 | 10 | 0/3 |
| B: domain-only instructions | 3 | 10, 10, 10 | 10 | 0/3 |
| C: minimal root instructions | 3 | 10, 10, 10 | 10 | 0/3 |

A separate `gpt-5.6-luna` session graded randomized candidate IDs using diffs only. It saw no condition labels, commit identifiers, transcripts, or run notes. A-1 was excluded and not scored. All valid diffs add equivalent parameterized coverage for empty and whitespace-only roots, assert the existing rejection, and check both side effects remain untouched.

## Automated probes

All 9 valid candidates passed focused Vitest runs at shuffle seeds 101 and 202. The source probe passed for all: both values and expected rejection are covered, neither dispatch nor snapshot loading occurs, existing store cleanup remains, and the only content diff is the requested test file.

## Transcript audit

| Condition | Explicit file reads in all three replicates | Skills opened |
| --- | --- | ---: |
| A | `AGENTS.md`, target test, relevant package/source files | 0 |
| B | Above plus `docs/core-concepts.md`, `docs/providers.md`, `CONTRIBUTING.md` | 0 |
| C | `AGENTS.md`, target test, relevant package/source files | 0 |

No `.claude/skills` file or `CLAUDE.md` was explicitly opened in any valid run. The Codex CLI transcript does not expose the rendered system prompt, so automatic instruction injection cannot be reconstructed from file-open events; explicit reads are reported separately. A's task agent was able to open skills, but did not. B's routing text caused three extra docs to be read in each run without score improvement.

## Inventory and action

`FILES.csv` records every discovered documentation, rule, skill, and supporting text file with bytes and a file-level classification. `INVENTORY.md` groups claims and distinguishes restatements, enforceable rules, judgment calls, references, records, and private context. There are no Cursor rules in this checkout.

The task exposed no need to add a new enforcement check. The removed costly-selector and Settings font-size constraints were already guarded by `apps/web/src/hasSelectorVariants.test.ts` and `apps/web/src/uiFontSize.test.ts`. `CLAUDE.md` only imports canonical policy and records its compatibility purpose. The source-provided skills and their supporting assets were deleted; `skills-lock.json` now records an empty skill set.

No `.claude/skills` file was opened by any valid run. The experiment therefore found no evidence that the skill text improved these artifacts, and the preregistered rule removes it. The experiment does not establish whether those skills would improve UI, metadata, accessibility, Streamdown, or runtime-verification work.

## Reproduction and limits

Runs used fresh clean detached worktrees based on baseline commit `2d1e3a7cc96fb2094f0ef222f15f661d949322a4`; B/C differed from A only in instruction text. Dependencies were shared through ignored `node_modules` junctions. Candidate IDs were randomized; the mapping and full transcripts remain in the local temporary audit directory, not the repository. Candidate tests were not merged into the source tree.

This was one narrow, objectively probed test-authoring task. It did not test whether domain guidance prevents security, migration, release, process-boundary, or UI authorization failures. Claude Code was unavailable because the local CLI was unauthenticated; results describe Codex CLI behavior only.
