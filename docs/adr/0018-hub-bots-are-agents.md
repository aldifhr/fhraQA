# Hub bots are agents, not task profiles

Status: accepted; phases 1-2 and private bot memory implemented.

## Context

Today a Hub bot is a worker `HubRole`: a label, a brief, optional capability
limits, and an optional model pin (`packages/contracts/src/hubRoles.ts`). The
coordinator routes a task by `roleId`; the server then creates a worker thread
for that task (`packages/contracts/src/hubWork.ts`). If the bot has no model
pin, the task follows the Hub's thread-model default. The bot therefore behaves
like a task profile or sub-agent template, not like an agent the user can talk
to, inspect, or keep across tasks.

OpenMausBot uses the opposite shape (studied as a reference; no code is copied):
each bot is a first-class roster member with its own identity, instructions,
model, memory workspace, main conversation, and task threads. Channels group
bots without cloning them, and a bot can run several threads under one identity.
The useful lesson is identity and ownership, not its cloud computers, app
marketplace, voice, or trigger systems.

## Scope

This decision applies **only inside a Hub**. It changes Hub worker bots and
their tasks; it does not change ordinary projects, standalone chats,
automations, provider sub-agents, or global thread/model defaults. A bot main
thread is a Hub member thread, and the coordinator remains the Hub's own
peer agent. Outside a Hub, work keeps today's thread and model behavior.

## Decision

Promote worker bots to persistent Hub agents:

1. **One bot is one agent identity.** A bot keeps a stable id, label,
   instructions, capability ceiling, repository scope, and one main thread.
   Direct chats with the bot use that main thread.
2. **One bot is one model.** `modelSelection` is required for every worker bot
   after migration. There is no “Use default” state for a bot; changing the
   model changes that bot only. Two bots may use the same or different
   providers and models.
3. **Tasks belong to a bot.** A delegated task names a bot, freezes that bot's
   model, brief and capability ceiling when the task starts, and runs in a task
   thread owned by the bot. The main thread remains the bot's standing
   conversation; task threads provide parallelism without losing bot identity.
4. **The coordinator stays a peer bot.** It is the `coordinator` kind with its
   own thread and routing authority. Worker bots are not sub-agents of the
   coordinator; the coordinator addresses them by bot id.
5. **Hub shared context stays shared.** Bot instructions narrow a bot's work;
   they never grant authority. Hub instructions, goal, and linked repositories
   remain Hub-level. Each bot also has private memory (`memory/bots/<botId>/`)
   that only its own threads read and write.

## Proposed contract shape

Keep the existing wire names where migration makes it worthwhile, but make the
target model explicit:

- `HubBot`: `id`, `label`, instructions (`brief`), required
  `modelSelection`, `readOnly`, `allowedCapabilities`, `repositoryScope`, and
  the bot's main `threadId` once provisioned.
- `HubRole` remains the decode compatibility shape for stored configs; saves
  normalize worker roles to bots with an explicit model and main thread.
- `ProjectAgentConfig.workerRouting.roles` is replaced by
  `ProjectAgentConfig.workerRouting.bots` on new saves, while older stored
  configs decode through the old field.
- `HubWorkItem.roleId` is superseded by `botId`; older items keep
  `roleId`/`roleLabel` for display and replay. New tasks also freeze the bot's
  model selection so later bot edits never change in-flight work.
- `ProjectAgentSummary` and the overview expose bot id, label, model, main
  thread id, and status for the Hub panel and focused Hub sidebar.

Bot main threads are ordinary threads in the Hub project. They appear as Hub
member threads, receive the Hub context packet plus the bot brief, and are
never created implicitly from a task. Creating or applying a bot provisions
its main thread deliberately; a task never needs a new bot thread.

## Routing and threading

- `@Bot` mentions and coordinator calls address a bot by id. Unknown ids,
  coordinator-as-worker ids, and out-of-scope repositories are rejected before
  task persistence, as today.
- The Hub's coordinator conversation is the shared group chat. A user message
  that mentions `@Bot` is routed to that bot, and the bot's final answer is
  shown in the same conversation under the user's message. The bot does not
  need to be opened in a separate thread to answer the group.
- Selecting a bot in the Hubs panel still opens its standing conversation for
  private or longer-running work.
- Coordinator-delegated work runs in a task thread owned by that bot. Follow-up
  work for the same task returns to that task thread; independent parallel
  work gets its own task thread under the same bot.
- Each bot has a bounded number of concurrent task threads. The Hub-wide
  worker limit still applies; a per-bot limit prevents one bot from consuming
  every slot. Exact defaults are an implementation detail of the server change.
- Model changes apply to the bot's main thread and to future tasks. In-flight
  tasks keep their frozen model.

## UI consequences

- The bot dialog requires an explicit provider and model; “Use default” is
  removed for bots. Templates assign explicit models when applied.
- The Hubs panel lists bots as agents: label, model, and status. Selecting a
  bot opens its main thread; its task threads remain grouped underneath. Bot
  replies to group-chat mentions appear inline under the addressed message.
- The focused Hub sidebar shows `Hubs` and the active hub's bots/tasks under
  that hub, rather than presenting bot work as anonymous threads.

## Migration

Migrations are additive and replay-safe:

1. Decode old configs with optional model pins.
2. On first bot save after upgrade, pin the currently effective model
   explicitly. Do not rewrite in-flight Hub work or task freezes.
3. Provision a main thread for each migrated worker bot lazily on first bot
   open or first routed task, whichever comes first. Until then the bot row
   shows its model and can provision on open.
4. Keep old `roleId` fields readable for stored work items and summaries.

Existing Hubs keep their files, coordinator, tasks, and settings. No task is
replayed under a different bot or model.

## Implementation phases

1. **Contracts and pure logic:** bot identity and required model, compatibility
   decoding, roster validation, and bot/task routing helpers.
2. **Server:** bot main-thread provisioning, task ownership by bot, frozen bot
   snapshots, per-bot concurrency, monitoring and summary updates.
3. **Web:** bot dialog, Hubs panel rows, focused Hub sidebar, and direct bot
   thread navigation.
4. **Docs and migration polish:** update Hubs docs and add replay/migration
   coverage.

## Non-goals

- Changing ordinary projects, standalone chats, automations, or global
  provider/sub-agent behavior outside a Hub.
- Cloud computers, connected-app marketplaces, voice, triggers, and team
  sharing from the reference product.
- Bot-to-bot conversations outside coordinator routing in the first slice.

## Verification

- Contract tests: old roster decode, required bot model, bot id stability.
- Server tests: mention routing, repository scope, frozen model and brief,
  per-bot concurrency, restart replay, and migration of an existing Hub.
- Browser tests: create/edit a bot with an explicit model, open its main
  thread, and see bot-owned tasks in the panel and focused sidebar.
- End-to-end smoke with two bots on different providers in one Hub.

## Rejected alternatives

- **Keep bots as task profiles and only pin models.** Simpler, but bots remain
  anonymous sub-agents with no standing conversation or identity.
- **One thread per bot for everything.** Gives each bot one conversation, but
  serializes independent tasks and conflates direct chat with delegated work.
- **Clone OpenMausBot's channel/computer model.** Out of scope; Fhra Hubs
  already own repositories, Library files, monitoring, and provider sessions.
