import { ProjectId } from "@fhra/contracts";
import { describe, expect, it } from "vitest";

import {
  buildRailItemOrder,
  buildWorkspaceSectionOrder,
  isProjectPagePathname,
  isRailPanelItemId,
  isWorkspaceSurfaceId,
  normalizeHiddenWorkspaceSurfaces,
  normalizeWorkspaceSectionOrder,
  railItemShowsPanel,
  railProjectShortcutKey,
  resolveRailShortcuts,
  toggleRailShortcutKey,
  railItemForPathname,
  workspaceSectionForProject,
  withKanbanWorkspaceRow,
  reconcileActiveRailItem,
  normalizeHiddenRailItems,
  normalizeRailItemOrder,
  isRailItemAvailable,
  RAIL_ORDERABLE_ITEM_IDS,
  WORKSPACE_SURFACE_IDS,
  workspaceSurfaceForPathname,
} from "./appRail.logic";

describe("rail item order", () => {
  it("completes a saved order with new items and drops unknown or duplicate ids", () => {
    expect(normalizeRailItemOrder(["automations", "gone", "home", "automations"])).toEqual([
      "automations",
      "home",
      "canvas",
      "notes",
      "whiteboards",
      "kanban",
      "tasks",
      "pullRequests",
      "apps",
    ]);
  });

  it("keeps Inbox and Hubs out of the rail even when a saved order lists them", () => {
    expect(normalizeRailItemOrder(["kanban", "inbox", "home", "studio", "spaces"])).toEqual([
      "kanban",
      "home",
      "canvas",
      "notes",
      "whiteboards",
      "tasks",
      "pullRequests",
      "automations",
      "apps",
    ]);
  });

  it("never keeps Home hidden", () => {
    expect(normalizeHiddenRailItems(["home", "kanban", "gone", "kanban"])).toEqual(["kanban"]);
  });

  it("drops hidden items unless active", () => {
    const order = normalizeRailItemOrder([]);
    expect(
      buildRailItemOrder({
        order,
        hidden: new Set(["kanban", "automations"]),
        activeItem: "automations",
        inboxAvailable: false,
      }),
    ).toEqual([
      "home",
      "canvas",
      "notes",
      "whiteboards",
      "tasks",
      "pullRequests",
      "automations",
      "apps",
    ]);
    expect(
      buildRailItemOrder({
        order,
        hidden: new Set(),
        activeItem: "home",
        inboxAvailable: true,
      }),
    ).toEqual(order);
  });

  it("never lists Inbox or Hubs on the rail", () => {
    expect(RAIL_ORDERABLE_ITEM_IDS).not.toContain("inbox");
    expect(RAIL_ORDERABLE_ITEM_IDS).not.toContain("studio");
    const available = { inboxAvailable: true };
    expect(RAIL_ORDERABLE_ITEM_IDS.filter((id) => isRailItemAvailable(id, available))).toEqual([
      "home",
      "canvas",
      "notes",
      "whiteboards",
      "kanban",
      "tasks",
      "pullRequests",
      "automations",
      "apps",
    ]);
    expect(isRailItemAvailable("inbox", available)).toBe(true);
  });

  it("keeps Canvas on the rail everywhere; Fhra Pro only marks it", () => {
    for (const inboxAvailable of [false, true])
      for (const inboxAvailable of [false, true])
        expect(isRailItemAvailable("canvas", { inboxAvailable })).toBe(true);
  });
});

describe("rail shortcuts", () => {
  const alpha = ProjectId.makeUnsafe("project-alpha");

  it("keeps saved shortcuts that still exist, in order, without duplicates", () => {
    const shortcuts = resolveRailShortcuts({
      keys: [railProjectShortcutKey(alpha), "space:gone", railProjectShortcutKey(alpha)],
      projectIds: new Set([alpha]),
    });
    expect(shortcuts.map((shortcut) => shortcut.key)).toEqual([railProjectShortcutKey(alpha)]);
  });

  it("toggles a shortcut in and out at the end of the rail", () => {
    const key = railProjectShortcutKey(alpha);
    expect(toggleRailShortcutKey(["a"], key)).toEqual(["a", key]);
    expect(toggleRailShortcutKey(["a", key], key)).toEqual(["a"]);
  });
});

describe("railItemShowsPanel", () => {
  it("hides the panel only for the full-width sections", () => {
    expect(railItemShowsPanel("kanban")).toBe(false);
    expect(railItemShowsPanel("tasks")).toBe(false);
    expect(railItemShowsPanel("pullRequests")).toBe(false);
    expect(railItemShowsPanel("inbox")).toBe(false);
    for (const id of ["notes", "whiteboards", "apps"] as const) {
      expect(railItemShowsPanel(id)).toBe(false);
    }
    for (const id of ["home", "automations", "settings"] as const) {
      expect(railItemShowsPanel(id)).toBe(true);
    }
  });
});

describe("isProjectPagePathname", () => {
  it("recognizes the project pages the rail's project icons open", () => {
    expect(isProjectPagePathname("/project/project-a")).toBe(true);
    expect(isProjectPagePathname("/project/project-a/thread/thread-a")).toBe(true);
    expect(isProjectPagePathname("/project/")).toBe(true);
    expect(isProjectPagePathname("/projectish")).toBe(false);
    expect(isProjectPagePathname("/chat/thread-a")).toBe(false);
    expect(isProjectPagePathname("/")).toBe(false);
  });
});

describe("railItemForPathname", () => {
  it("maps route prefixes to their rail item and everything else to null", () => {
    expect(railItemForPathname("/inbox")).toBe("inbox");
    expect(railItemForPathname("/kanban")).toBe("kanban");
    expect(railItemForPathname("/tasks")).toBe("tasks");
    expect(railItemForPathname("/pull-requests/42")).toBe("pullRequests");
    expect(railItemForPathname("/automations")).toBe("automations");
    expect(railItemForPathname("/hubish")).toBeNull();
    expect(railItemForPathname("/settings")).toBe("settings");
    expect(railItemForPathname("/skills")).toBe("apps");
    expect(railItemForPathname("/skills/")).toBe("apps");
    expect(railItemForPathname("/plugins")).toBe("apps");
    expect(railItemForPathname("/plugins/")).toBe("apps");
    expect(railItemForPathname("/notes")).toBe("notes");
    expect(railItemForPathname("/notes/")).toBe("notes");
    expect(railItemForPathname("/whiteboards")).toBe("whiteboards");
    expect(railItemForPathname("/apps")).toBe("apps");
    expect(railItemForPathname("/app-themes")).toBe("apps");
    expect(railItemForPathname("/kanbanish")).toBeNull();
    expect(railItemForPathname("/")).toBeNull();
    expect(railItemForPathname("/thread-1")).toBeNull();
  });
});

describe("reconcileActiveRailItem", () => {
  it("lets a route match win and otherwise falls back to the current panel", () => {
    const base = { onStudioSurface: false, panelView: "home" } as const;
    expect(reconcileActiveRailItem({ ...base, current: "home", pathname: "/kanban" })).toBe(
      "kanban",
    );
    expect(reconcileActiveRailItem({ ...base, current: "kanban", pathname: "/thread-1" })).toBe(
      "home",
    );
    expect(reconcileActiveRailItem({ ...base, current: "settings", pathname: "/skills" })).toBe(
      "apps",
    );
  });
});

describe("workspace surfaces", () => {
  it("knows the Workspace ids and keeps them out of the rail panel ids", () => {
    expect(WORKSPACE_SURFACE_IDS).toContain("inbox");
    expect(WORKSPACE_SURFACE_IDS).not.toContain("settings");
    expect(isWorkspaceSurfaceId("skills")).toBe(false);
    expect(isWorkspaceSurfaceId("apps")).toBe(true);
    expect(isWorkspaceSurfaceId("settings")).toBe(false);
    expect(isRailPanelItemId("home")).toBe(true);
    expect(isRailPanelItemId("inbox")).toBe(false);
  });

  it("completes a saved order with new surfaces and drops unknown or duplicate ids", () => {
    expect(normalizeWorkspaceSectionOrder(["automations", "gone", "inbox", "automations"])).toEqual(
      [
        "automations",
        "inbox",
        "canvas",
        "notes",
        "whiteboards",
        "kanban",
        "tasks",
        "pullRequests",
        "apps",
      ],
    );
  });

  it("normalizes hidden surfaces and never lets the rail keys leak in", () => {
    expect(normalizeHiddenWorkspaceSurfaces(["home", "inbox", "inbox"])).toEqual(["inbox"]);
  });

  it("drops hidden rows unless they are the open surface, and gates Inbox", () => {
    expect(
      buildWorkspaceSectionOrder({
        order: WORKSPACE_SURFACE_IDS,
        hidden: new Set(["automations"]),
        activeSurface: "automations",
        inboxAvailable: false,
      }),
    ).toEqual([
      "canvas",
      "notes",
      "whiteboards",
      "kanban",
      "tasks",
      "pullRequests",
      "automations",
      "apps",
    ]);
  });

  it("maps routes to their surface and leaves Settings and threads alone", () => {
    expect(workspaceSurfaceForPathname("/inbox")).toBe("inbox");
    expect(workspaceSurfaceForPathname("/skills")).toBe("apps");
    expect(workspaceSurfaceForPathname("/notes")).toBe("notes");
    expect(workspaceSurfaceForPathname("/whiteboards")).toBe("whiteboards");
    expect(workspaceSurfaceForPathname("/apps")).toBe("apps");
    expect(workspaceSurfaceForPathname("/app-themes")).toBe("apps");
    expect(workspaceSurfaceForPathname("/settings")).toBeNull();
    expect(workspaceSurfaceForPathname("/thread-1")).toBeNull();
  });

  it("keeps Tasks and other project-only rows out of Home", () => {
    expect(workspaceSectionForProject(WORKSPACE_SURFACE_IDS, null)).toEqual([
      "inbox",
      "automations",
      "apps",
    ]);
    expect(
      workspaceSectionForProject(WORKSPACE_SURFACE_IDS, ProjectId.makeUnsafe("project-1")),
    ).toEqual(["inbox", "canvas", "notes", "whiteboards", "kanban", "tasks", "pullRequests"]);
  });

  it("restores Kanban's own row beside the Tasks slot and keeps it off Home", () => {
    const rows = withKanbanWorkspaceRow(["inbox", "tasks", "pullRequests", "apps"], new Set());
    expect(rows).toEqual(["inbox", "tasks", "kanban", "pullRequests", "apps"]);
    expect(workspaceSectionForProject(rows, ProjectId.makeUnsafe("project-1"))).toEqual([
      "inbox",
      "tasks",
      "kanban",
      "pullRequests",
    ]);
    expect(workspaceSectionForProject(rows, null)).toEqual(["inbox", "apps"]);
  });

  it("keeps a hidden Kanban row hidden and leaves an existing row where it is", () => {
    expect(withKanbanWorkspaceRow(["inbox", "tasks"], new Set(["kanban"]))).toEqual([
      "inbox",
      "tasks",
    ]);
    expect(withKanbanWorkspaceRow(["inbox", "kanban", "tasks"], new Set())).toEqual([
      "inbox",
      "kanban",
      "tasks",
    ]);
  });
});
