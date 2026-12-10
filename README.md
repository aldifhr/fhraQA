<div align="center">
  <h1>FhraQA</h1>
  <p><strong>An AI QA workspace for browser-driven testing.</strong><br>
  Explore a live app, report real defects with evidence, and keep verified flows as regression tests — from one local-first desktop application.</p>
  <p>
    <a href="https://github.com/aldifhr/fhraQA/releases/latest">Download</a>
    &nbsp;·&nbsp;
    <a href="./docs/README.md">Documentation</a>
    &nbsp;·&nbsp;
    <a href="./QA-PLAYBOOK.md">QA playbook</a>
    &nbsp;·&nbsp;
    <a href="https://github.com/aldifhr/fhraQA/issues/new/choose">Report an issue</a>
  </p>
</div>

<details open>
  <summary><strong>Table of contents</strong></summary>

- [How FhraQA is organized](#how-fhraqa-is-organized)
- [Capabilities](#capabilities)
- [QA workflow](#qa-workflow)
- [Installation](#installation)
- [Contributing](#contributing)
- [License](#license)

</details>

> [!NOTE]
> FhraQA is early-stage software. APIs and interface details remain under active development.

## How FhraQA is organized

| Layer                | Responsibility                                                         |
| -------------------- | ---------------------------------------------------------------------- |
| **Project**          | The target repository or app under test, its context, and settings.    |
| **QA thread**        | One testing assignment: the prompt, transcript, findings, and history. |
| **Provider session** | The authenticated agent runtime that drives the browser and tools.     |
| **Workspace tools**  | Browser, terminal, changes, files, editor, previews, and Git.          |

FhraQA always runs in QA posture. New threads start in `approval-required`, and full access is
not available. The agent reads code, runs checks, drives the integrated browser, and writes
reports; it changes application source only when fixing is in scope.

## Capabilities

### 1. Exploratory QA sessions

Give the agent a URL, a build, or a flow to investigate. It plans the highest-risk paths —
authentication, money, data loss, permissions — and drives the target in the integrated
browser instead of generating throwaway Playwright scripts.

- Browser navigation, clicks, typing, snapshots, screenshots, console and network logs
- Each browser action appears as its own row in the transcript
- Stable `BUG-<area>-<n>` reports, or an explicit "No findings" result

### 2. Findings and evidence

The Bugs panel collects defect reports from the session so they survive scrolling and review.

| Field           | Purpose                                                   |
| --------------- | --------------------------------------------------------- |
| **Severity**    | Critical, High, Medium, or Low.                           |
| **Environment** | Target URL, browser or runtime, and date.                 |
| **Steps**       | Reproduction steps a second person can follow.            |
| **Expected**    | Observable behavior that should happen.                   |
| **Actual**      | Observable behavior that did happen.                      |
| **Evidence**    | Screenshot, log, trace, command output, or artifact path. |

The **Findings** view aggregates reports across sessions, with search and triage filters.

### 3. Regression tests and schedules

When a flow is approved, turn it into a durable check: a Playwright spec for UI, a `node:test`
case for API, a k6 scenario for load, or a manual case when it needs human judgment. Run saved
checks on demand or on a schedule, and keep each run attached to its result and evidence.

### 4. Integrated workspace tools

The tools surrounding a QA session stay on the same task surface, so exploration and review
remain connected.

| Surface            | Purpose                                                                   |
| ------------------ | ------------------------------------------------------------------------- |
| **Browser**        | Drive and observe the app under test, with screenshots and logs as proof. |
| **Changes**        | Inspect diffs and review state when a fix is in scope.                    |
| **Terminal**       | Run commands, tests, and inspection tools in the project environment.     |
| **Files / Editor** | Read the target's source, configs, and existing tests in context.         |
| **Git**            | Work with branches, commits, pushes, and pull requests when asked.        |

### 5. Provider-native integrations

FhraQA connects to agent runtimes that are installed and authenticated locally. The current
development build includes the following integrations:

| Runtime              | Local integration                                                  |
| -------------------- | ------------------------------------------------------------------ |
| **Codex**            | Codex CLI / app-server                                             |
| **Claude**           | Claude Code                                                        |
| **Cursor**           | Cursor agent runtime                                               |
| **Antigravity**      | Antigravity CLI                                                    |
| **Grok**             | Grok Build                                                         |
| **Droid**            | Factory Droid                                                      |
| **OpenCode**         | OpenCode and its configured model providers                        |
| **Pi**               | Pi and its configured model providers                              |
| **Devin**            | Devin CLI                                                          |
| **Custom endpoints** | Settings → Providers → Custom providers; FhraQA runs the turn loop |

### 6. Isolated parallel work

Managed worktrees keep parallel sessions from modifying the same checkout, and handoffs
preserve project context when a task moves to another provider or toolchain.

- Run a session in a local checkout or an isolated managed worktree
- Keep parallel threads from touching the same files unintentionally
- Hand off a task without losing its context
- Review the resulting diff before it leaves the workspace

### 7. Local-first shell

Projects, transcripts, findings, provider credentials, and settings stay on the machine.
The shell supports light and dark themes, typography controls, density preferences, and
workspace settings.

## QA workflow

1. **Explore** — pick the highest-risk flows and drive the app in the integrated browser.
2. **Report** — file each defect with reproduction steps, expected vs. actual, and evidence.
3. **Save** — turn an approved flow into a regression test.
4. **Run** — execute saved tests on demand, per pull request, or on a schedule.

Read [QA-PLAYBOOK.md](./QA-PLAYBOOK.md) for the full operating rules, input contract, test
design standard, evidence requirements, and bug report format.

## Installation

### Desktop application

Download the latest build from [GitHub Releases](https://github.com/aldifhr/fhraQA/releases).

Current native release targets are Windows x64, macOS Intel, macOS Apple Silicon, and Linux x64.

Workspace Git features require [Git 2.29 or newer](https://github.com/git/git/blob/v2.29.0/Documentation/RelNotes/2.29.0.txt). Background refreshes preserve the FETCH_HEAD used by explicit fetch workflows. Ahead/behind counts use local refs and can update on the next status poll, up to 60 seconds after a successful background refresh; status reads do not wait for the remote.

### Provider setup

FhraQA uses the provider installations and subscriptions already configured on the local
machine. Install and authenticate the runtime you intend to use before starting a session.
For Codex sessions, follow the [Codex CLI setup](https://github.com/openai/codex).

### Run from source

The development checkout uses [Bun 1.4.5](https://bun.sh/) and [Node.js 24.13.1](https://nodejs.org/).

```console
git clone https://github.com/aldifhr/fhraQA.git
cd fhraQA
bun install
bun run dev
```

`bun run typecheck` checks all workspaces with TypeScript 7 and the native Effect checker.
CI and each workspace's `typecheck` script use the same compiler. Use the named scripts rather
than a bare `tsc`, whose version depends on the current directory.

## Contributing

Bug reports, reliability improvements, performance work, documentation, and maintenance
changes are welcome.

Read [CONTRIBUTING.md](./CONTRIBUTING.md) before opening a pull request. For a reproducible
problem, [open an issue](https://github.com/aldifhr/fhraQA/issues/new/choose) with the FhraQA
version, operating system, runtime, and relevant logs.

## License

FhraQA is licensed under the [MIT License](./LICENSE).
