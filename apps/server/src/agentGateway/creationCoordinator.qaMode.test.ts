import { assert, it } from "@effect/vitest";
import {
  ProjectId,
  ThreadId,
  type FhraCreateThreadsInput,
  type OrchestrationCommand,
  type OrchestrationThreadShell,
  type RuntimeMode,
} from "@fhra/contracts";
import { Effect, Layer, Option } from "effect";

import type { ServerConfigShape } from "../config.ts";
import type { GitCoreShape } from "../git/Services/GitCore.ts";
import type { OrchestrationEngineShape } from "../orchestration/Services/OrchestrationEngine.ts";
import type { ProjectionSnapshotQueryShape } from "../orchestration/Services/ProjectionSnapshotQuery.ts";
import { SqlitePersistenceMemory } from "../persistence/Layers/Sqlite.ts";
import type { ProviderDiscoveryServiceShape } from "../provider/Services/ProviderDiscoveryService.ts";
import { makeCreateThreadsHandler } from "./creationCoordinator.ts";
import { AgentGatewayOperationRepositoryLive } from "./Layers/AgentGatewayOperationRepository.ts";
import { AgentGatewayOperationRepository } from "./Services/AgentGatewayOperationRepository.ts";

const NOW = "2026-12-10T10:00:00.000Z";
const PROJECT_ID = ProjectId.makeUnsafe("qa-mode-project");
const CALLER_ID = ThreadId.makeUnsafe("qa-mode-caller");
const TARGET = { provider: "codex", model: "gpt-5.5" } as const;

const caller: OrchestrationThreadShell = {
  id: CALLER_ID,
  projectId: PROJECT_ID,
  title: "QA caller",
  modelSelection: TARGET,
  runtimeMode: "approval-required",
  interactionMode: "default",
  envMode: "local",
  branch: null,
  worktreePath: null,
  associatedWorktreePath: null,
  associatedWorktreeBranch: null,
  associatedWorktreeRef: null,
  createBranchFlowCompleted: false,
  isPinned: false,
  parentThreadId: null,
  subagentAgentId: null,
  subagentNickname: null,
  subagentRole: null,
  forkSourceThreadId: null,
  lastKnownPr: null,
  latestTurn: null,
  latestUserMessageAt: null,
  createdAt: NOW,
  updatedAt: NOW,
  archivedAt: null,
  handoff: null,
  session: null,
};

const makeFixture = Effect.fn(function* (callerRuntimeMode: RuntimeMode) {
  const operationRepository = yield* AgentGatewayOperationRepository;
  const commands: OrchestrationCommand[] = [];
  const handler = yield* makeCreateThreadsHandler({
    operationRepository,
    orchestrationEngine: {
      dispatch: (command: OrchestrationCommand) =>
        Effect.sync(() => {
          commands.push(command);
          return { sequence: commands.length };
        }),
    } as unknown as OrchestrationEngineShape,
    snapshotQuery: {
      getProjectShellById: () =>
        Effect.succeed(
          Option.some({
            id: PROJECT_ID,
            kind: "project",
            title: "QA",
            workspaceRoot: "/tmp/qa-mode",
            defaultModelSelection: null,
            scripts: [],
            isPinned: false,
            createdAt: NOW,
            updatedAt: NOW,
          }),
        ),
    } as unknown as ProjectionSnapshotQueryShape,
    providerDiscovery: {
      listModels: () => Effect.succeed({ models: [{ slug: TARGET.model, name: TARGET.model }] }),
    } as unknown as ProviderDiscoveryServiceShape,
    git: {} as GitCoreShape,
    serverConfig: { worktreesDir: "/tmp/qa-mode-worktrees" } as ServerConfigShape,
    loadProviderAvailabilities: Effect.succeed(new Map()),
    requireThreadShell: () => Effect.succeed({ ...caller, runtimeMode: callerRuntimeMode }),
  });
  const context = {
    kind: "provider-session" as const,
    callerThreadId: CALLER_ID,
    callerTurnId: `qa-turn-${callerRuntimeMode}`,
    assertAuthority: () => Effect.void,
  };
  // Unique per fixture: operations are keyed by caller turn + request id and the
  // persistence layer is shared across the tests in this file.
  const input: typeof FhraCreateThreadsInput.Type = {
    requestId: `qa-mode-request-${callerRuntimeMode}`,
    threads: [{ prompt: "Verify the checkout flow", target: TARGET }],
  };
  return { handler, commands, context, input };
});

const layer = it.layer(
  AgentGatewayOperationRepositoryLive.pipe(Layer.provideMerge(SqlitePersistenceMemory)),
);

layer("FhraQA creation policy", (it) => {
  it.effect("rejects full-access creation before dispatching", () =>
    Effect.gen(function* () {
      const fixture = yield* makeFixture("full-access");
      const result = yield* fixture.handler(
        { ...fixture.input, threads: [{ ...fixture.input.threads[0]!, runtimeMode: "full-access" }] },
        fixture.context,
      );
      assert.equal(result.isError, true);
      assert.include(JSON.stringify(result), "capability_denied");
      assert.deepEqual(fixture.commands, []);
    }),
  );

  it.effect("defaults FhraQA creation to approval-required even for a full-access caller", () =>
    Effect.gen(function* () {
      const fixture = yield* makeFixture("full-access");
      const result = yield* fixture.handler(fixture.input, fixture.context);
      assert.notEqual(result.isError, true);
      const create = fixture.commands.find((command) => command.type === "thread.create");
      assert.equal(create?.runtimeMode, "approval-required");
    }),
  );

  it.effect("defaults new threads to approval-required", () =>
    Effect.gen(function* () {
      const fixture = yield* makeFixture("approval-required");
      const result = yield* fixture.handler(fixture.input, fixture.context);
      assert.notEqual(result.isError, true);
      const start = fixture.commands.find((command) => command.type === "thread.turn.start");
      assert.equal(
        start?.runtimeMode,
        "approval-required",
        JSON.stringify(fixture.commands.map((command) => command.type)),
      );
    }),
  );
});
