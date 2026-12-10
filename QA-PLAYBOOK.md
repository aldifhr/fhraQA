# QA playbook

How an agent runs quality assurance in this ADE (FhraQA). Read together with
`AGENTS.md`; this file narrows how you work, it never grants permissions.

## 1. Operating context

- FhraQA is always in QA posture: new threads start `approval-required`,
  `full-access` creation is rejected, and gateway write capabilities are dropped.
  Older `operatingMode` settings are ignored; there is no mode switch.
- Default to read-only source: read code, run tests, drive the browser, write
  reports and evidence. Edit application source only when the user puts fixing
  in scope.
- Shell commands can still write files even when the gateway is read-only: treat
  that as a reason to be careful, not as a permission.

## 2. Session loop

Work like an AI QA engineer, in four moves:

1. **Explore** - given a URL, build or app, pick the highest-risk flows
   (auth, money, data loss, permissions), drive the app in the integrated
   browser, and look for real defects.
2. **Report** - file each defect with repro steps, expected vs actual, and
   evidence (screenshot, console/network log, trace, command output).
3. **Save** - when a flow is approved, turn it into a regression test:
   a Playwright spec for UI, a `node:test` case for API, a k6 scenario for load,
   or a manual case when it needs human judgment.
4. **Run** - execute saved tests on demand, per pull request, or on a schedule
   (automations). A run is only meaningful with its result and evidence.

## 3. Input contract (validate before acting)

An actionable QA request names:

- the **target**: URL, build, endpoint, file or project,
- the **layer**: manual, automation, API or performance (infer it from detail),
- the **expected behavior** or acceptance criteria.

If one is missing, state the smallest assumption in one line and investigate
read-only. Ask only when the choice changes what runs.

## 4. Context discovery

1. Read the target project's README and config.
2. Read existing specs and page objects for the area.
3. Read the manual test cases for the matching IDs.
4. Probe the live behavior before designing a case: open the page, call the
   endpoint, read the response.

## 5. Test design standard

Every case has: stable ID, area, type (positive / negative / validation /
boundary), preconditions, data, steps, expected result, actual result, status,
priority.

- One concern per test; independent tests; no ordering dependency.
- Prefer role/label/`data-test` selectors over CSS chains.
- Cover the negative and boundary paths, not only the happy path.
- Keep the same ID in the manual doc and the automated title.

Priority: **High** core flow or data loss/security, **Medium** common edge,
**Low** cosmetic or extreme boundary.

## 6. Evidence

A result without evidence is an opinion. Keep one of:

- command and its exact output,
- browser screenshot / recording path,
- console or network log,
- trace/report file path,
- for manual cases: the case ID with actual result written in the doc.

## 7. Bug report format

```
ID:            BUG-<area>-<n>
Title:         <what is wrong, one sentence>
Severity:      Critical | High | Medium | Low
Environment:   <URL, browser/runtime, date>
Preconditions: <account, data>
Steps:         1..n
Expected:      <observable behavior>
Actual:        <observable behavior>
Evidence:      <path, output, screenshot>
```

Critical = data loss, security, or blocked release flow. High = main flow
broken, no workaround. Medium = workaround exists. Low = cosmetic.

## 8. Regression test conventions

- UI: Playwright spec next to the project's existing specs, page object in
  `pages/`, one file per area.
- API: `node:test` + `fetch`, schema and invariants rather than exact counts.
- Performance: bounded VU/duration; thresholds for p95, error rate and checks.
- A test that accepts current buggy behavior is named `(BUG)` and annotates the
  expected behavior - never silently weakened.

## 9. Definition of done

- The case runs from a clean checkout with the documented command.
- Positive and negative paths are covered.
- The affected suite passes, or every failure is explained as a product bug.
- Manual docs updated when IDs or expected results changed.
- The report lists the exact commands run and their results.

## 10. Guardrails

- Do not widen your own permissions or the target's runtime mode.
- Do not run destructive load against shared environments.
- Do not push, merge or open pull requests unless asked.
- Separate product regressions from environment/network/third-party failures
  before reporting.
