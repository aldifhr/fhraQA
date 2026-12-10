import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { IconSearch } from "@tabler/icons-react";

import { RouteSurface, RouteSurfaceHeader } from "~/components/RouteSurface";
import { threadRouteTarget } from "~/lib/threadRoutes";
import { useStore } from "~/store";
import type { ThreadId } from "@fhra/contracts";

type Finding = {
  id: string;
  title: string;
  description: string;
  severity: "high" | "medium" | "low";
  threadId: ThreadId;
  session: string;
  reported: string;
};

function findingsFromText(text: string): Array<Pick<Finding, "title" | "description" | "severity">> {
  const reports: Array<Pick<Finding, "title" | "description" | "severity">> = [];
  const heading = /^#{1,4}\s*(?:bug report|finding|bug)\s*[:#-]?\s*(.+?)\s*$/gim;
  let match: RegExpExecArray | null;
  while ((match = heading.exec(text))) {
    const title = match[1]?.trim();
    if (!title) continue;
    const next = heading.exec(text);
    const end = next ? next.index : text.length;
    if (next) heading.lastIndex = next.index;
    const body = text.slice(match.index + match[0].length, end).trim();
    const severity = /\bhigh\b/i.test(body) ? "high" : /\b(low|minor)\b/i.test(body) ? "low" : "medium";
    reports.push({ title, description: body.split(/\n\s*(?:expected|actual|steps to reproduce)\s*:?/i)[0]?.trim() ?? body, severity });
  }
  return reports;
}

export function FindingsView() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");
  const [triage, setTriage] = useState("Needs review");
  const threadIds = useStore((value) => value.threadIds ?? []);
  const shells = useStore((value) => value.threadShellById ?? {});
  const messageIds = useStore((value) => value.messageIdsByThreadId ?? {});
  const messages = useStore((value) => value.messageByThreadId ?? {});
  const projects = useStore((value) => value.projects);
  const findings = useMemo(() => {
    const projectNames = new Map(projects.map((project) => [project.id, project.name]));
    return threadIds.flatMap((threadId) => {
      const shell = shells[threadId];
      if (!shell) return [];
      return (messageIds[threadId] ?? []).flatMap((messageId) => {
        const message = messages[threadId]?.[messageId];
        if (!message) return [];
        return findingsFromText(message.text).map((finding, index) => ({
          ...finding,
          id: `${threadId}-${messageId}-${index}-${finding.title}`,
          threadId,
          session: shell.title || projectNames.get(shell.projectId) || "Session",
          reported: message.createdAt,
        }));
      });
    }).sort((a, b) => Date.parse(b.reported) - Date.parse(a.reported));
  }, [messageIds, messages, projects, shells, threadIds]);
  const filtered = findings.filter((finding) =>
    `${finding.title} ${finding.description} ${finding.session}`.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <RouteSurface>
      <RouteSurfaceHeader><h1 className="text-ui font-medium">Findings</h1><span className="ms-auto text-ui-sm text-muted-foreground">Analytics</span></RouteSurfaceHeader>
      <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-auto p-4">
        <div className="flex flex-wrap items-center gap-2">
          <label className="flex h-8 w-64 items-center gap-2 rounded-md border border-border px-2.5 text-muted-foreground">
            <IconSearch size={15} /><input aria-label="Search findings" placeholder="Search findings..." value={query} onChange={(event) => setQuery(event.target.value)} className="min-w-0 flex-1 bg-transparent text-ui-sm text-foreground outline-none" />
          </label>
          <button className="h-8 rounded-md border border-border px-2.5 text-ui-sm">Group by&nbsp; None</button>
          <label className="flex h-8 items-center gap-2 rounded-md border border-border px-2 text-ui-sm"><span>Triage</span><span>is</span><select value={triage} onChange={(event) => setTriage(event.target.value)} className="bg-transparent"><option>Needs review</option><option>Accepted</option><option>All</option></select></label>
        </div>
        <div className="min-w-[850px] overflow-hidden rounded-md border border-border">
          <div className="grid grid-cols-[24px_minmax(320px,1fr)_90px_130px_180px_110px] items-center border-b border-border px-2 py-2 text-ui-sm font-medium">
            <input type="checkbox" aria-label="Select all findings" /> <span>Finding</span><span>Severity ↓</span><span>Triage</span><span>Session</span><span>Reported</span>
          </div>
          {filtered.map((finding) => (
            <button key={finding.id} onClick={() => void navigate(threadRouteTarget(finding.threadId))} className="grid w-full grid-cols-[24px_minmax(320px,1fr)_90px_130px_180px_110px] items-center border-b border-border px-2 py-2 text-left last:border-b-0 hover:bg-muted/50">
              <input type="checkbox" aria-label={`Select ${finding.title}`} onClick={(event) => event.stopPropagation()} />
              <span className="min-w-0 pe-3"><strong className="block truncate text-ui-sm font-medium">{finding.title}</strong><span className="block truncate text-ui-sm text-muted-foreground">{finding.description || "No description provided."}</span></span>
              <span className="text-ui-xs">{finding.severity}</span><span className="text-ui-xs text-muted-foreground">◌ {triage}</span><span className="truncate pe-2 text-ui-sm">{finding.session}</span><time className="text-ui-sm text-muted-foreground" dateTime={finding.reported}>{Number.isFinite(Date.parse(finding.reported)) ? new Intl.RelativeTimeFormat(undefined, { numeric: "auto" }).format(-Math.max(0, Math.floor((Date.now() - Date.parse(finding.reported)) / 86_400_000)), "day") : "—"}</time>
            </button>
          ))}
          {filtered.length === 0 ? <div className="p-10 text-center text-ui-sm text-muted-foreground">{findings.length ? "No findings match your search." : "No findings yet. Findings reported in QA sessions will appear here."}</div> : null}
        </div>
        <footer className="flex items-center justify-between text-ui-sm text-muted-foreground"><span>{filtered.length} findings</span><span>Rows per page&nbsp; 50　　Page 1 of 1</span></footer>
      </main>
    </RouteSurface>
  );
}
