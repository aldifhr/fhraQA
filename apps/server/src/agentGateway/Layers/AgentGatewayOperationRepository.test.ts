import { assert, it } from "@effect/vitest";
import { ProjectId, ThreadId } from "@fhra/contracts";
import { Effect, Layer } from "effect";
import * as SqlClient from "effect/unstable/sql/SqlClient";
import { expect } from "vitest";

import { SqlitePersistenceMemory } from "../../persistence/Layers/Sqlite.ts";
import { notifyAfterCommit } from "../../persistence/commitNotifications.ts";
import {
  AGENT_GATEWAY_OPERATION_TRANSITIONS,
  AgentGatewayOperationRepository,
  canTransitionAgentGatewayOperation,
  type AgentGatewayOperationStatus,
} from "../Services/AgentGatewayOperationRepository.ts";
import { AgentGatewayOperationRepositoryLive } from "./AgentGatewayOperationRepository.ts";

const layer = it.layer(
  AgentGatewayOperationRepositoryLive.pipe(Layer.provideMerge(SqlitePersistenceMemory)),
);

const base = {
  operationId: "operation-1",
  callerThreadId: "caller-1",
  callerTurnId: "turn-1",
  operationKind: "create_threads" as const,
  requestId: "request-1",
  fingerprint: "fingerprint-1",
  requestedCount: 2,
  planJson: '{"threads":["one","two"]}',
  now: "2026-07-16T00:00:00.000Z",
};

layer("AgentGatewayOperationRepository", (it) => {
  it.effect("distinguishes request conflicts from a second plan in the same turn", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const scoped = { ...base, callerTurnId: "turn-2", operationId: "operation-2" };
      yield* repository.reserve(scoped);

      assert.equal(
        (yield* repository.reserve({
          ...scoped,
          operationId: "operation-2-conflict",
          fingerprint: "different",
        })).kind,
        "idempotency_conflict",
      );
      assert.equal(
        (yield* repository.reserve({
          ...scoped,
          operationId: "operation-2-locked",
          requestId: "request-2",
          fingerprint: "different",
        })).kind,
        "creation_plan_locked",
      );
    }),
  );

  it.effect("counts all distinct waves against the turn budget and replays exact requests", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const first = {
        ...base,
        operationId: "wave-1",
        callerTurnId: "turn-waves",
        requestedCount: 19,
        allowAdditionalPlans: true,
      };
      const second = { ...first, operationId: "wave-2", requestId: "wave-2", requestedCount: 1 };
      const competing = { ...second, operationId: "wave-3", requestId: "wave-3" };
      assert.equal((yield* repository.reserve(first)).kind, "reserved");
      const reservations = yield* Effect.all(
        [repository.reserve(second), repository.reserve(competing)],
        { concurrency: "unbounded" },
      );
      assert.deepEqual(reservations.map(({ kind }) => kind).toSorted(), [
        "reserved",
        "turn_creation_limit",
      ]);
      assert.equal((yield* repository.reserve(first)).kind, "replay");
      assert.equal(
        (yield* repository.reserve({ ...first, fingerprint: "changed" })).kind,
        "idempotency_conflict",
      );
      assert.equal(
        (yield* repository.getByScope({ ...first, requestId: first.requestId }))?.operationId,
        first.operationId,
      );
    }),
  );

  it.effect("persists completion results for restart-safe replay", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const scoped = { ...base, callerTurnId: "turn-3", operationId: "operation-3" };
      yield* repository.reserve(scoped);
      yield* repository.markDispatching({ operationId: scoped.operationId, now: scoped.now });
      yield* repository.complete({
        operationId: scoped.operationId,
        resultJson: '{"threadIds":["a","b"]}',
        now: "2026-07-16T00:00:02.000Z",
      });

      const stored = yield* repository.getById(scoped.operationId);
      assert.equal(stored?.status, "completed");
      assert.equal(stored?.resultJson, '{"threadIds":["a","b"]}');
    }),
  );

  it.effect("keeps interrupted operations visible for deterministic startup compensation", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const scoped = { ...base, callerTurnId: "turn-4", operationId: "operation-4" };
      yield* repository.reserve(scoped);
      yield* repository.markDispatching({ operationId: scoped.operationId, now: scoped.now });

      assert.isTrue(
        (yield* repository.listNonTerminal()).some(
          (operation) => operation.operationId === scoped.operationId,
        ),
      );
      yield* repository.markCompensating({
        operationId: scoped.operationId,
        now: "2026-07-16T00:00:03.000Z",
      });
      assert.equal((yield* repository.getById(scoped.operationId))?.status, "compensating");
    }),
  );

  it.effect("records worktree ownership only after a dispatching operation created it", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const scoped = {
        ...base,
        callerTurnId: "turn-worktree",
        operationId: "operation-worktree",
        requestedCount: 1,
        planJson: JSON.stringify([
          {
            workspaceRoot: "/repo",
            environment: "worktree",
            newBranch: "agent/owned",
            plannedWorktreePath: "/worktrees/owned",
            ownershipPreflightPassed: true,
            ids: { threadId: "child-owned", compensateCommandId: "delete-child-owned" },
          },
        ]),
      };
      yield* repository.reserve(scoped);
      assert.isFalse(
        yield* repository.recordWorktreeCreated({
          operationId: scoped.operationId,
          index: 0,
          workspaceRoot: "/repo",
          path: "/worktrees/owned",
          branch: "agent/owned",
          token: "owner-token",
          gitDir: "/repo/.git/worktrees/owned",
          head: "0123456789abcdef",
          now: scoped.now,
        }),
      );
      yield* repository.markDispatching({ operationId: scoped.operationId, now: scoped.now });
      assert.isTrue(
        yield* repository.recordWorktreeCreated({
          operationId: scoped.operationId,
          index: 0,
          workspaceRoot: "/repo",
          path: "/worktrees/owned",
          branch: "agent/owned",
          token: "owner-token",
          gitDir: "/repo/.git/worktrees/owned",
          head: "0123456789abcdef",
          now: "2026-07-16T00:00:01.000Z",
        }),
      );
      expect(
        JSON.parse((yield* repository.getById(scoped.operationId))!.planJson)[0],
      ).toMatchObject({
        worktreeOwnership: {
          operationId: scoped.operationId,
          path: "/worktrees/owned",
          branch: "agent/owned",
          token: "owner-token",
          gitDir: "/repo/.git/worktrees/owned",
          head: "0123456789abcdef",
        },
      });
    }),
  );

  it.effect("deletes a caller-purged live operation as soon as it terminalizes", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const sql = yield* SqlClient.SqlClient;
      const scoped = { ...base, callerTurnId: "turn-purged", operationId: "operation-purged" };
      yield* repository.reserve(scoped);
      yield* repository.markDispatching({ operationId: scoped.operationId, now: scoped.now });
      yield* sql`
        UPDATE agent_gateway_operations
        SET caller_purged_at = '2026-07-16T00:00:01.000Z'
        WHERE operation_id = ${scoped.operationId}
      `;
      yield* repository.fail({
        operationId: scoped.operationId,
        errorJson: '{"code":"recovered"}',
        now: "2026-07-16T00:00:02.000Z",
      });
      assert.isNull(yield* repository.getById(scoped.operationId));
    }),
  );

  it.effect("retains sanitized caller-purged operations while compensation is retryable", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const sql = yield* SqlClient.SqlClient;
      const scoped = {
        ...base,
        callerTurnId: "turn-purged-retry",
        operationId: "operation-purged-retry",
      };
      yield* repository.reserve(scoped);
      yield* repository.markDispatching({ operationId: scoped.operationId, now: scoped.now });
      yield* sql`
        UPDATE agent_gateway_operations
        SET caller_purged_at = '2026-07-16T00:00:01.000Z'
        WHERE operation_id = ${scoped.operationId}
      `;
      yield* repository.recordCompensationFailure({
        operationId: scoped.operationId,
        errorJson: '{"code":"cleanup_pending","path":"/private/worktree"}',
        now: "2026-07-16T00:00:02.000Z",
      });

      const stored = yield* repository.getById(scoped.operationId);
      assert.equal(stored?.status, "compensating");
      assert.equal(stored?.errorJson, '{"code":"cleanup_pending"}');
      assert.notInclude(stored?.errorJson ?? "", "/private/worktree");
      assert.isTrue(
        (yield* repository.listNonTerminal()).some(
          (operation) => operation.operationId === scoped.operationId,
        ),
      );
    }),
  );

  it.effect("serializes concurrent reservation and dispatch claims", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const scoped = { ...base, callerTurnId: "turn-5", operationId: "operation-5" };
      const reservations = yield* Effect.all(
        [repository.reserve(scoped), repository.reserve(scoped)],
        { concurrency: "unbounded" },
      );
      assert.sameMembers(
        reservations.map((reservation) => reservation.kind),
        ["reserved", "replay"],
      );
      const claims = yield* Effect.all(
        [
          repository.markDispatching({ operationId: scoped.operationId, now: scoped.now }),
          repository.markDispatching({ operationId: scoped.operationId, now: scoped.now }),
        ],
        { concurrency: "unbounded" },
      );
      assert.sameMembers(claims, [true, false]);
      assert.equal(
        (yield* repository.listNonTerminal()).filter(
          (operation) => operation.callerTurnId === scoped.callerTurnId,
        ).length,
        1,
      );
    }),
  );

  // Drive every repository write from every status. Guarded writes must follow the declared
  // table; unguarded ones are pinned as unguarded, because they rely on `markDispatching`
  // electing a single writer per operation rather than on a SQL status check.
  it.effect("moves an operation only along the declared lifecycle transitions", () =>
    Effect.gen(function* () {
      const repository = yield* AgentGatewayOperationRepository;
      const sql = yield* SqlClient.SqlClient;
      const now = "2026-07-16T01:00:00.000Z";
      const statuses = Object.keys(
        AGENT_GATEWAY_OPERATION_TRANSITIONS,
      ) as AgentGatewayOperationStatus[];
      const helpers: Record<
        string,
        {
          readonly to: AgentGatewayOperationStatus;
          readonly from: ReadonlyArray<AgentGatewayOperationStatus>;
          readonly guarded: boolean;
          readonly run: (operationId: string) => Effect.Effect<unknown, unknown>;
        }
      > = {
        markDispatching: {
          to: "dispatching",
          from: ["reserved"],
          guarded: true,
          run: (operationId) => repository.markDispatching({ operationId, now }),
        },
        markCompensating: {
          to: "compensating",
          from: ["reserved", "dispatching", "compensating"],
          guarded: true,
          run: (operationId) => repository.markCompensating({ operationId, now }),
        },
        recordCompensationFailure: {
          to: "compensating",
          from: ["dispatching", "compensating"],
          guarded: true,
          run: (operationId) =>
            repository.recordCompensationFailure({ operationId, errorJson: "{}", now }),
        },
        complete: {
          to: "completed",
          from: statuses,
          guarded: false,
          run: (operationId) => repository.complete({ operationId, resultJson: "{}", now }),
        },
        fail: {
          to: "failed",
          from: statuses,
          guarded: false,
          run: (operationId) => repository.fail({ operationId, errorJson: "{}", now }),
        },
      };

      for (const [name, helper] of Object.entries(helpers)) {
        for (const from of statuses) {
          const operationId = `lifecycle-${name}-${from}`;
          yield* repository.reserve({
            ...base,
            operationId,
            callerTurnId: `turn-${operationId}`,
            requestId: `request-${operationId}`,
          });
          yield* sql`
            UPDATE agent_gateway_operations SET status = ${from} WHERE operation_id = ${operationId}
          `;

          yield* helper.run(operationId);

          const acts = helper.from.includes(from);
          assert.equal(
            (yield* repository.getById(operationId))?.status,
            acts ? helper.to : from,
            `${name}: ${from}`,
          );
          if (helper.guarded && acts && from !== helper.to) {
            assert.isTrue(canTransitionAgentGatewayOperation(from, helper.to), `${name}: ${from}`);
          }
        }
      }
    }),
  );
});
