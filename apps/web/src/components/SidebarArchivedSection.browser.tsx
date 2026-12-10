// FILE: SidebarArchivedSection.browser.tsx
// Purpose: Browser characterization for the sidebar's archived-thread grouping,
//          subtree representation, restore, and subtree deletion.
// Layer: Browser UI test

import "../index.css";

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "vitest-browser-react";

const harness = vi.hoisted(() => ({
  threadShells: [] as Array<Record<string, unknown>>,
  projects: [{ id: "project-1", name: "Project One" }] as Array<{ id: string; name: string }>,
  removeDeletedThreadFromClientState: vi.fn(),
  confirm: vi.fn(async (_message: string) => true),
  deleteArchivedThreadsFromClient: vi.fn(async (_input: { threadIds: string[] }) => {}),
  unarchiveThreadFromClient: vi.fn(async () => {}),
}));

vi.mock("~/storeSelectors", () => ({
  createThreadShellsSelector: () => () => harness.threadShells,
}));

vi.mock("~/store", () => ({
  useStore: (selector: (store: Record<string, unknown>) => unknown) =>
    selector({
      projects: harness.projects,
      removeDeletedThreadFromClientState: harness.removeDeletedThreadFromClientState,
    }),
}));

vi.mock("~/nativeApi", () => {
  const api = { dialogs: { confirm: harness.confirm }, orchestration: {} };
  return { readNativeApi: () => api };
});

vi.mock("~/lib/archivedThreadDelete", () => ({
  deleteArchivedThreadsFromClient: harness.deleteArchivedThreadsFromClient,
}));

vi.mock("~/lib/threadArchive", () => ({
  unarchiveThreadFromClient: harness.unarchiveThreadFromClient,
}));

import { useSidebarArchivedSectionStore } from "~/sidebarArchivedSectionStore";

import { SidebarArchivedSection } from "./SidebarArchivedSection";

function thread(overrides: Record<string, unknown>) {
  return {
    id: "thread",
    title: "Thread",
    projectId: "project-1",
    parentThreadId: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    archivedAt: null,
    ...overrides,
  };
}

describe("SidebarArchivedSection", () => {
  beforeEach(() => {
    useSidebarArchivedSectionStore.setState({ expanded: true });
  });

  afterEach(() => {
    document.body.innerHTML = "";
    harness.threadShells = [];
    harness.projects = [{ id: "project-1", name: "Project One" }];
    harness.confirm.mockClear();
    harness.deleteArchivedThreadsFromClient.mockClear();
    harness.unarchiveThreadFromClient.mockClear();
    useSidebarArchivedSectionStore.setState({ expanded: false });
  });

  it("sorts archived threads once and keeps orphaned projects visible", async () => {
    harness.threadShells = [
      thread({
        id: "older",
        title: "Older archived",
        archivedAt: "2026-01-02T00:00:00.000Z",
      }),
      thread({
        id: "newer",
        title: "Newer archived",
        archivedAt: "2026-01-03T00:00:00.000Z",
      }),
      thread({
        id: "orphan",
        title: "Orphan archived",
        projectId: "missing-project",
        archivedAt: "2026-01-04T00:00:00.000Z",
      }),
    ];

    await render(<SidebarArchivedSection />);

    const text = document.body.textContent ?? "";
    expect(text.indexOf("Newer archived")).toBeLessThan(text.indexOf("Older archived"));
    expect(text).toContain("Unknown project");
    expect(text).toContain("Orphan archived");
  });

  it("lists each archived subtree once and exposes a child archived without its parent", async () => {
    harness.threadShells = [
      thread({ id: "active-parent", title: "Active parent" }),
      thread({
        id: "recoverable-child",
        title: "Recoverable archived child",
        parentThreadId: "active-parent",
        archivedAt: "2026-01-02T00:00:00.000Z",
      }),
      thread({
        id: "archived-parent",
        title: "Archived parent",
        archivedAt: "2026-01-03T00:00:00.000Z",
      }),
      thread({
        id: "represented-child",
        title: "Represented archived child",
        parentThreadId: "archived-parent",
        archivedAt: "2026-01-03T00:00:00.000Z",
      }),
    ];

    await render(<SidebarArchivedSection />);

    const text = document.body.textContent ?? "";
    expect(text).toContain("Recoverable archived child");
    expect(text).toContain("Archived parent");
    expect(text).not.toContain("Represented archived child");
  });

  it("restores an archived thread", async () => {
    harness.threadShells = [
      thread({ id: "only", title: "Only archived", archivedAt: "2026-01-02T00:00:00.000Z" }),
    ];

    const screen = await render(<SidebarArchivedSection />);
    await screen.getByRole("button", { name: "Restore" }).click();

    await vi.waitFor(() =>
      expect(harness.unarchiveThreadFromClient).toHaveBeenCalledWith(expect.anything(), "only"),
    );
  });

  it("deletes the archived subtree, children before the parent, after one confirmation", async () => {
    harness.threadShells = [
      thread({ id: "parent", title: "Archived parent", archivedAt: "2026-01-02T00:00:00.000Z" }),
      thread({
        id: "child",
        title: "Archived child",
        parentThreadId: "parent",
        archivedAt: "2026-01-02T00:00:00.000Z",
      }),
    ];

    const screen = await render(<SidebarArchivedSection />);
    await screen.getByRole("button", { name: "Delete" }).click();

    await vi.waitFor(() =>
      expect(harness.deleteArchivedThreadsFromClient).toHaveBeenCalledOnce(),
    );
    expect(harness.confirm).toHaveBeenCalledOnce();
    expect(harness.deleteArchivedThreadsFromClient.mock.calls[0]?.[0]).toMatchObject({
      threadIds: ["child", "parent"],
    });
  });

  it("does not delete anything when the confirmation is cancelled", async () => {
    harness.threadShells = [
      thread({ id: "only", title: "Only archived", archivedAt: "2026-01-02T00:00:00.000Z" }),
    ];
    harness.confirm.mockResolvedValueOnce(false);

    const screen = await render(<SidebarArchivedSection />);
    await screen.getByRole("button", { name: "Delete" }).click();

    await vi.waitFor(() => expect(harness.confirm).toHaveBeenCalledOnce());
    expect(harness.deleteArchivedThreadsFromClient).not.toHaveBeenCalled();
  });
});
