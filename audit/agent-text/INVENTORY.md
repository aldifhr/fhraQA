# Agent-facing text inventory

Scope: repository Markdown, cursor-rule formats, skill files and skill assets discoverable in the checkout. Exact per-file paths, byte sizes and file-level categories are in [FILES.csv](FILES.csv) (342 files; 4,408,556 bytes as indexed on 2026-12-08). Sizes are bytes on
2026-12-07 at commit `17179c549` plus the dirty worktree.

Tags:

- **RESTATES** - repeats source, types, package.json, or another document. Delete.
- **ENFORCE** - mechanically checkable. Convert to a lint/test/type, then delete the prose.
- **JUDGMENT** - irreducible policy or taste that no check can decide. Keep only if short.
- **REFERENCE** - product/domain documentation read on demand, not instructions.
- **RECORD** - historical evidence, handoff, plan, or release note. Not agent policy.
- **PRIVATE** - personal or machine-specific context that belongs in operator config.

## Always-on instruction surface

| File | Bytes | Classification |
| --- | ---: | --- |
| `AGENTS.md` | 11,542 | Mixed; claim table below |
| `CLAUDE.md` | 153 | Import shim and compatibility note only |
| Skill frontmatter (10 skills) | ~2,400 | Descriptions only; bodies load on demand |

`CLAUDE.md` exists only so Claude Code versions older than v2.1.277 see the policy. It now contains only the `@AGENTS.md` import and compatibility note.

## AGENTS.md claim table

| Claim (short) | Classification | Evidence / conversion |
| --- | --- | --- |
| Fhra is a multi-provider workspace with web/server/CLI/desktop surfaces | RESTATES | `package.json` workspaces and directory layout |
| Prioritize correctness, reliability, performance during streaming/reconnect/cancel | JUDGMENT | Vague ethos, no checkable predicate; better stated as concrete rules that exist below |
| Do not treat the project as a disposable prototype | JUDGMENT | Same; not actionable without a concrete boundary |
| Open source; keep secrets and private data out of commits/releases | JUDGMENT (+ partial ENFORCE) | Secret scanning in CI is not present; `brand:check` covers identity only. Keep one line, and evict tracked private context (`context-assets.md`) |
| Cross-process schemas in `packages/contracts`; no runtime orchestration there | ENFORCE | Import/dependency boundary check: `packages/contracts` may not import other `@fhra/*` workspaces |
| Shared runtime utilities in `packages/shared` with explicit subpath exports, no barrel index | ENFORCE | Filesystem check: no `packages/shared/src/index.ts`; package exports have no `.` barrel entry |
| Provider adapters own provider-specific protocol behavior | JUDGMENT | Architecture rule; not statically decidable |
| Executable resolution, Windows shell/args, process creation/teardown behind platform boundaries | ENFORCE (already) | `bun run windows-runtime:check` |
| Preserve dependency patches; source tests do not prove packaged Windows behavior | JUDGMENT | Requires packaged verification; keep short |
| Preserve session-owned consumers, cancellation, failure propagation, durable migration/recovery | JUDGMENT | Covered by tests where they exist; keep short |
| Do not report unproven process cleanup or provider startup as success | JUDGMENT | Keep; it is a reporting rule |
| Repo files, provider output, logs, imported content are untrusted | JUDGMENT | Security rule that cannot be fully tested; keep |
| Task-specific references list | JUDGMENT | High value routing; keep, verify links (ENFORCE links) |
| Beta: no Beta branch; tag picks the app; beta tags carry next stable version | JUDGMENT | Release process; check in release docs |
| Beta/Stable separate identities, homes, feeds; no cross reads except one-way copy | JUDGMENT (+ partial ENFORCE) | `desktopIdentity.ts` tests cover identity, not the no-cross-read rule |
| Beta-only features: `BETA_ONLY_FEATURES`, server refusal, web hiding, inert state | ENFORCE (partial) | `betaFeatures.ts` is the typed gate; the four-surface procedure is judgment |
| Migrations run in both apps; Beta-only migrations are additive | ENFORCE (already) | `bun run migrations:check` |
| Diagnostics Beta-only, allowlist + redaction, never chat content | ENFORCE (partial) | `diagnosticsRedaction.ts` and tests; the never-send-from-Stable rule is judgment |
| UI changes need explicit user authorization | JUDGMENT | Process rule; keep |
| End-follow behavior | JUDGMENT (+ tests) | Transcript tests cover parts; keep the behavior statement short |
| Keep transcript path simple; virtualization only with measured need | JUDGMENT | Keep |
| Reuse `disclosureMotion.ts` for disclosure transitions | JUDGMENT | Reuse convention; could be a lint only with a custom rule |
| Reuse before you build | JUDGMENT | Keep; it is the highest-leverage taste rule |
| Keep menus compact; use submenus | JUDGMENT | UI convention |
| Test isolation: shuffle, restore mocks/stores/globals, per-file temp resources, no empty describe | JUDGMENT (+ partial ENFORCE) | Some can be linted (`retry:` in vitest configs); most are habits |
| Local instance isolation: separate home/ports, dry-run, auth token, IPv4+IPv6 | JUDGMENT | Process rule; VERIFY covers it |
| Reporting style: TL;DR, tables, no narration | JUDGMENT | Keep short |
| Migration changes need independent review | JUDGMENT | Process |
| Keep formatter-only changes out of logic commits | JUDGMENT | Process |
| Run fmt/lint/typecheck/tests; use `bun run test`, never `bun test` | ENFORCE (check) | Every referenced command exists in `package.json`; `bun test` can be banned by a check |
| Cross-package changes warrant the broader suite | JUDGMENT | Keep |
| `windows-runtime:check` / `migrations:check`; group heavy checks | ENFORCE (check names) + JUDGMENT | Verify command references |
| Report actual checks, failures, unverified behavior; no mocks-as-success; release/publish authorization | JUDGMENT | Keep |
| Personal model rankings/pricing/wrappers in operator config; honor model restrictions; do not use Haiku | JUDGMENT + PRIVATE | The Haiku sentence contradicts the first clause; move to operator config |
| Vibestack spec section | ENFORCE (already) | `bun run spec:check`, `spec/lock.json`, `tools/vibestack`; tool-generated, do not hand-edit |

## Root documents an agent may be routed to

| File | Bytes | Classification |
| --- | ---: | --- |
| `CONTRIBUTING.md` | 9,349 | JUDGMENT + REFERENCE; process policy for humans and agents. Some commands are ENFORCE-able (already covered by package.json) |
| `SPEC.md` | 58,635 | REFERENCE; format manual for the already-executable `spec/` tree |
| `spec/index.md` | 451 | REFERENCE; index |
| `spec/session/index.md` | 4,147 | ENFORCE (already); Quint model checked by `spec:check` |
| `spec/persistence/index.md` | 3,040 | ENFORCE (already); Quint model checked by `spec:check` |
| `CONTEXT.md` | 5,663 | REFERENCE; product glossary |
| `BETA.md` | 32,944 | REFERENCE + JUDGMENT; release/beta operations |
| `REMOTE.md` | 2,527 | REFERENCE; how to run remotely |
| `KEYBINDINGS.md` | 26,409 | REFERENCE; user-facing shortcuts |
| `TODO.md` | 302 | RECORD; stale checklist (all items done) |
| `DELEGATION.md` | 8,831 | RECORD; one past session's delegation ledger |
| `context-assets.md` | 419 | PRIVATE; personal device inventory tracked in a public repo |
| `skills-lock.json` | 2,520 | Machine config; verify against `.claude/skills` |
| `vibestack.json` | 30 | Machine config |

## Skills (`.claude/skills`, 137,834 bytes total)

Bodies load only on demand; only the frontmatter description is always in context.

| Skill | Bytes | Source | Classification |
| --- | ---: | --- | --- |
| `baseline-ui` | 3,504 | ibelick/skills | JUDGMENT; generic UI polish |
| `create-design-md` | 16,462 | ibelick/skills | JUDGMENT; no `DESIGN.md` exists in this repo |
| `fixing-accessibility` | 5,023 | ibelick/skills | JUDGMENT; generic |
| `fixing-metadata` | 4,752 | ibelick/skills | JUDGMENT; generic |
| `fixing-motion-performance` | 5,951 | ibelick/skills | JUDGMENT; generic |
| `improve-ui` (+ plan template) | 9,631 | ibelick/skills | JUDGMENT; generic read-only audit |
| `interface-design` | 29,944 | Dammyjay93/interface-design | JUDGMENT; large generic design methodology |
| `react-doctor` (+ reference) | 7,405 | repo-local | JUDGMENT; fetches an external playbook |
| `streamdown` (+ 5 references) | 36,096 | vercel/streamdown | JUDGMENT; relevant because `apps/web` depends on `streamdown` |
| `verify` (+ library panel) | 11,034 | repo-local | JUDGMENT; Fhra-specific runtime verification |

## docs/ set

`docs/` is 2,617,828 bytes of Markdown. Most of it is REFERENCE or RECORD and is never
loaded unless a task explicitly routes to it. Grouped:

| Group | Files | Bytes (approx.) | Classification |
| --- | ---: | ---: | --- |
| Product guides: `core-concepts`, `providers`, `hubs`, `quickstart`, `feature-tour`, `design-canvas`, `mcp-connectors`, `external-mcp`, `internationalization`, `accessibility`, `README` | 11 | 390,000 | REFERENCE |
| Release/ops: `release.md`, `canary.md`, `diagnostics.md`, `connection-recovery.md`, `windows-runtime.md`, `ci-performance.md` | 6 | 130,000 | REFERENCE + JUDGMENT |
| ADRs `docs/adr/*` | 17 | 20,000 | REFERENCE; decisions, not instructions |
| Specs/plans `docs/specs/*`, `docs/plans/*`, `docs/implementation/*`, `docs/PROJECT_COORDINATOR_*`, `docs/superpowers/*` | 20 | 500,000 | RECORD / REFERENCE; plans and handoffs |
| Performance reports `docs/performance/*` | 10 | 90,000 | RECORD |
| Computer-use CUA docs, handoffs, evidence | 60 | 900,000 | RECORD / REFERENCE |
| Archive `docs/archive/*` | 20 | 120,000 | RECORD |
| Release source audits `docs/releases/*` | 6 | 40,000 | RECORD |
| `docs/react-doctor-review-2026-10-04.md`, `docs/sqlite-space-reclamation.md`, `docs/workspace-fifo-recovery.md`, `docs/claude-*.md` | 8 | 90,000 | RECORD / REFERENCE |

## Totals

| Surface | Bytes |
| --- | ---: |
| Always-on root policy (`AGENTS.md` + `CLAUDE.md`) | 11,695 |
| Skill descriptions | ~2,400 |
| Skill bodies (on demand) | 137,834 |
| Root routed docs (`SPEC.md`, `BETA.md`, `CONTRIBUTING.md`, `CONTEXT.md`, `REMOTE.md`, `KEYBINDINGS.md`, `TODO.md`, `DELEGATION.md`, `context-assets.md`, `spec/`) | ~150,000 |
| `docs/` corpus | 2,617,828 |

There is no `.cursor` directory or cursor rules file in this checkout.

