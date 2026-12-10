# FhraQA documentation

This folder keeps the guides that stay in sync with the repository. Product-level docs live
alongside the code they describe, so a change lands with its documentation.

- [QA playbook](../QA-PLAYBOOK.md) — the Explore → Report → Save → Run loop, test design standard, evidence, and bug report format.
- [Core concepts](./core-concepts.md) — projects, threads, environments, provider sessions, and Git ownership.
- [Providers](./providers.md) — what FhraQA manages and what stays provider-owned.
- [External MCP integrations](./external-mcp.md) — pair another local app with a scoped FhraQA task surface.
- [Connectors](./mcp-connectors.md) — sign in to remote MCP servers (Supabase, Linear, ...) for agents in FhraQA.
- [Release process](./release.md) — release and signing setup checklist.
- [Beta channel](../BETA.md) — the packaged Beta flavor, its isolated update feed, and how beta releases are cut.
- [Canary workflow](./canary.md) — install, update, operate, and roll back an isolated Canary build.
- [Accessibility](./accessibility.md) — the transcript's region, the skip control, and response announcements.

Other material lives in [docs/archive](./archive/) for historical reference.

## Origin and upstream

FhraQA builds on [Synara](https://github.com/Emanuele-web04/synara), a local-first workspace
for coding agents, and keeps its MIT license. The original copyright notices remain in
[LICENSE](../LICENSE); FhraQA's product identity, QA workflow, findings surfaces, and runtime
policy are defined in this repository.

Upstream source: <https://github.com/Emanuele-web04/synara>
