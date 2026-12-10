import { beforeEach, describe, expect, it } from "vitest";

import { useRailShellStore } from "./railShellStore";

describe("railShellStore", () => {
  beforeEach(() => {
    useRailShellStore.setState({
      activeItem: "home",
      panelView: "home",
      activeSurface: null,
      reconciledRouteKey: null,
    });
  });

  it("selectPanelItem sets both the active item and the panel view", () => {
    useRailShellStore.getState().selectPanelItem("home");
    const state = useRailShellStore.getState();
    expect(state.activeItem).toBe("home");
    expect(state.panelView).toBe("home");
  });

  it("reconciles legacy Skills links to the Apps item", () => {
    const { reconcile } = useRailShellStore.getState();
    reconcile({
      pathname: "/skills",
      workspaceMode: false,
    });
    expect(useRailShellStore.getState().activeItem).toBe("apps");
  });

  it("reconcile keeps a clicked panel item until the pathname changes", () => {
    const { reconcile, selectPanelItem } = useRailShellStore.getState();
    reconcile({
      pathname: "/pull-requests",
      workspaceMode: false,
    });
    expect(useRailShellStore.getState().activeItem).toBe("pullRequests");
    selectPanelItem("home");
    reconcile({
      pathname: "/pull-requests",
      workspaceMode: false,
    });
    expect(useRailShellStore.getState().activeItem).toBe("home");
    reconcile({ pathname: "/kanban", workspaceMode: false });
    expect(useRailShellStore.getState().activeItem).toBe("kanban");
  });

  it("workspace mode keeps the rail on a panel item and derives the surface from the route", () => {
    const { reconcile, selectPanelItem } = useRailShellStore.getState();
    selectPanelItem("home");
    reconcile({
      pathname: "/skills",
      workspaceMode: true,
    });
    const state = useRailShellStore.getState();
    expect(state.activeItem).toBe("home");
    expect(state.activeSurface).toBe("apps");
    reconcile({
      pathname: "/",
      workspaceMode: true,
    });
    expect(useRailShellStore.getState().activeSurface).toBeNull();
  });

  it("legacy mode clears the workspace surface", () => {
    useRailShellStore.setState({ activeSurface: "inbox" });
    useRailShellStore.getState().reconcile({
      pathname: "/inbox",
      workspaceMode: false,
    });
    expect(useRailShellStore.getState().activeSurface).toBeNull();
  });
});
