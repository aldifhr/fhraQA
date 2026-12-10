import { afterEach, describe, expect, it, vi } from "vitest";
import { EnvironmentId, ProjectId, ThreadId, type RemoteExecutionScope } from "@fhra/contracts";

function memoryStorage(): Storage {
  const data = new Map<string, string>();
  return {
    get length() {
      return data.size;
    },
    key: (i) => [...data.keys()][i] ?? null,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => {
      data.set(key, value);
    },
    removeItem: (key) => {
      data.delete(key);
    },
    clear: () => data.clear(),
  };
}
async function windowStorage(
  storage: Storage,
  environmentId: string,
  remote: RemoteExecutionScope | null = null,
) {
  vi.resetModules();
  const { initializeExecutionContext } = await import("./executionContext");
  const descriptor = {
    environmentId: EnvironmentId.makeUnsafe(environmentId),
    label: environmentId,
    platform: { os: "darwin" as const, arch: "arm64" as const },
    serverVersion: "1",
    capabilities: { repositoryIdentity: true },
  };
  initializeExecutionContext({ controller: descriptor, execution: descriptor, remote });
  return (await import("./executionStorage")).createExecutionStorage(storage);
}
afterEach(() => vi.resetModules());
describe("execution persistence", () => {
  it("isolates the open-tab store between connected computers", async () => {
    const disk = memoryStorage();
    vi.stubGlobal("localStorage", disk);
    vi.stubGlobal("window", Object.assign(new EventTarget(), { localStorage: disk }));
    const readStores = async (environmentId: string) => {
      await windowStorage(disk, environmentId);
      const { useOpenThreadTabsStore } = await import("../../openThreadTabsStore");
      return { tabs: useOpenThreadTabsStore.getState() };
    };
    try {
      const local = await readStores("book");
      local.tabs.openThreadTab(ThreadId.makeUnsafe("same-thread"));
      const other = await readStores("mini");
      expect(other.tabs.threadIds).toEqual([]);
      other.tabs.openThreadTab(ThreadId.makeUnsafe("remote-thread"));
      const restored = await readStores("book");
      expect(restored.tabs.threadIds).toEqual(["same-thread"]);
    } finally {
      vi.unstubAllGlobals();
    }
  });
  it("copies legacy only to its verified local owner and never resurrects a removed draft", async () => {
    const disk = memoryStorage();
    disk.setItem("draft", "legacy-local");
    const local = await windowStorage(disk, "local-a");
    expect(local.getItem("draft")).toBe("legacy-local");
    local.removeItem("draft");
    expect((await windowStorage(disk, "local-a")).getItem("draft")).toBeNull();
    expect(disk.getItem("draft")).toBe("legacy-local");
    expect((await windowStorage(disk, "different-local")).getItem("draft")).toBeNull();
  });
  it("separates identical thread keys by host and account, including scoped cleanup", async () => {
    const disk = memoryStorage();
    const local = await windowStorage(disk, "controller");
    local.setItem("thread-same", "local draft");
    const a: RemoteExecutionScope = {
      environmentId: "mini",
      accountAuthority: "https://account.test",
      userId: "a",
      organizationId: "org",
      channel: "beta",
    };
    const remoteA = await windowStorage(disk, "mini", a);
    expect(remoteA.getItem("thread-same")).toBeNull();
    remoteA.setItem("thread-same", "private A");
    const remoteB = await windowStorage(disk, "mini", { ...a, userId: "b" });
    expect(remoteB.getItem("thread-same")).toBeNull();
    remoteB.setItem("thread-same", "private B");
    remoteB.clear();
    expect((await windowStorage(disk, "mini", a)).getItem("thread-same")).toBe("private A");
    expect((await windowStorage(disk, "controller")).getItem("thread-same")).toBe("local draft");
  });
});
