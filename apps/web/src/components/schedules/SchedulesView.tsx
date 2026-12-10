import { useState } from "react";
import { IconCalendarClock, IconPlus, IconSearch, IconUser } from "@tabler/icons-react";

import { RouteSurface, RouteSurfaceHeader } from "~/components/RouteSurface";

export function SchedulesView() {
  const [query, setQuery] = useState("");
  const [owner, setOwner] = useState("Anyone");

  return (
    <RouteSurface>
      <RouteSurfaceHeader>
        <h1 className="text-ui font-medium">Schedules</h1>
      </RouteSurfaceHeader>
      <div className="flex shrink-0 flex-wrap items-center gap-2 px-4 py-3">
        <label className="flex h-8 w-64 items-center gap-2 rounded-md border border-border px-2.5 text-muted-foreground">
          <IconSearch size={15} aria-hidden="true" />
          <input
            aria-label="Search schedules"
            placeholder="Search schedules..."
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="min-w-0 flex-1 bg-transparent text-ui-sm text-foreground outline-none"
          />
        </label>
        <label className="flex h-8 items-center gap-2 rounded-md border border-border px-2.5 text-ui-sm">
          <IconUser size={14} aria-hidden="true" />
          <span>Owner</span>
          <span className="text-muted-foreground">is</span>
          <select
            aria-label="Filter schedules by owner"
            value={owner}
            onChange={(event) => setOwner(event.target.value)}
            className="cursor-pointer bg-transparent text-muted-foreground outline-none"
          >
            <option>Anyone</option>
            <option>Me</option>
          </select>
        </label>
        <button
          type="button"
          aria-label="Add schedule filter"
          title="Add filter"
          className="inline-flex size-8 items-center justify-center rounded-md border border-dashed border-border text-muted-foreground hover:bg-muted hover:text-foreground"
        >
          <IconPlus size={16} />
        </button>
      </div>
      <main className="flex min-h-0 flex-1 items-center justify-center overflow-auto p-8">
        <div className="flex max-w-md flex-col items-center text-center">
          <div className="mb-4 flex size-9 items-center justify-center rounded-md bg-muted text-foreground">
            <IconCalendarClock size={18} stroke={1.7} aria-hidden="true" />
          </div>
          <h2 className="text-ui font-medium">No schedules yet</h2>
          <p className="mt-2 max-w-xs text-ui-sm leading-relaxed text-muted-foreground">
            Start recurring QA sessions without kicking each one off by hand.
          </p>
          <button
            type="button"
            className="mt-5 inline-flex h-8 items-center gap-1.5 rounded-md bg-lime-400 px-3 text-ui-sm font-medium text-black hover:bg-lime-300"
          >
            <IconPlus size={15} aria-hidden="true" />
            New schedule
          </button>
        </div>
      </main>
    </RouteSurface>
  );
}
