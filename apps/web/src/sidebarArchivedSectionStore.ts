// FILE: sidebarArchivedSectionStore.ts
// Purpose: Open state for the sidebar's Archived section, so archive undo toasts can
//          reveal the list without reaching into Sidebar's local state.
// Layer: UI state
// Exports: useSidebarArchivedSectionStore

import { create } from "zustand";

interface SidebarArchivedSectionState {
  readonly expanded: boolean;
  readonly setExpanded: (expanded: boolean) => void;
  readonly open: () => void;
  readonly toggle: () => void;
}

export const useSidebarArchivedSectionStore = create<SidebarArchivedSectionState>()((set) => ({
  expanded: false,
  setExpanded: (expanded) => set({ expanded }),
  open: () => set({ expanded: true }),
  toggle: () => set((state) => ({ expanded: !state.expanded })),
}));
