import { useMemo, useState } from "react";

import { extractQaFindings, type QaFinding } from "./qaFinding.logic";

type InspectorTab = "Agents" | "Test cases" | "Bugs";

function FindingCard({
  finding,
  copied,
  onCopy,
  onOpenBrowser,
}: {
  finding: QaFinding;
  copied: boolean;
  onCopy: () => void;
  onOpenBrowser: () => void;
}) {
  return (
    <article className="rounded-lg border border-border p-4">
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <span className="rounded-md border border-border px-2 py-1 text-ui-xs text-muted-foreground">
          Needs review
        </span>
        {finding.severity ? (
          <span className="rounded-md border border-border px-2 py-1 text-ui-xs text-muted-foreground">
            {finding.severity}
          </span>
        ) : null}
      </div>
      <h2 className="text-ui-lg font-semibold leading-snug">{finding.title}</h2>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={onCopy}
          className="rounded-md bg-lime-400 px-3 py-1.5 text-ui-sm font-medium text-black hover:bg-lime-300"
        >
          {copied ? "Copied fix prompt" : "Copy fix prompt"}
        </button>
        <button
          type="button"
          onClick={onOpenBrowser}
          className="text-ui-sm text-primary hover:underline"
        >
          Open live browser
        </button>
      </div>
      {finding.description ? (
        <p className="mt-2 text-ui-sm leading-relaxed text-muted-foreground">
          {finding.description}
        </p>
      ) : null}
      {(
        [
          ["Expected", finding.expected],
          ["Actual", finding.actual],
          ["Steps to reproduce", finding.steps],
          ["Environment", finding.environment],
          ["Evidence", finding.evidence],
        ] as const
      ).map(([label, value]) =>
        value ? (
          <section key={label} className="mt-4">
            <h3 className="mb-1.5 text-ui-sm font-medium">{label}</h3>
            <p className="whitespace-pre-wrap text-ui-sm leading-relaxed text-muted-foreground">
              {value}
            </p>
          </section>
        ) : null,
      )}
    </article>
  );
}

/** QA inspector dock: uses reports found in the active transcript and links back to the live browser. */
export function QaSessionInspector({
  messages,
  agentCount,
  onOpenBrowser,
}: {
  messages: readonly string[];
  agentCount: number;
  onOpenBrowser: () => void;
}) {
  const [tab, setTab] = useState<InspectorTab>("Bugs");
  const [copiedIndex, setCopiedIndex] = useState<number | null>(null);
  const findings = useMemo(() => extractQaFindings(messages), [messages]);
  const counts: Record<InspectorTab, number> = {
    Agents: agentCount,
    "Test cases": 0,
    Bugs: findings.length,
  };

  return (
    <aside className="flex min-h-0 w-[min(34vw,390px)] min-w-[310px] shrink-0 flex-col border-l border-border bg-background">
      <div className="flex h-11 shrink-0 items-stretch gap-1 overflow-x-auto border-b border-border px-2">
        {(["Agents", "Test cases", "Bugs"] as const).map((item) => (
          <button
            key={item}
            type="button"
            onClick={() => setTab(item)}
            className={`shrink-0 border-b-2 px-2 text-ui-sm ${tab === item ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground"}`}
          >
            {item}
            <span className="ml-1.5 text-ui-xs text-muted-foreground">{counts[item]}</span>
          </button>
        ))}
        <button
          type="button"
          aria-label="Open browser"
          title="Open browser"
          onClick={onOpenBrowser}
          className="ml-auto px-2 text-muted-foreground hover:text-foreground"
        >
          ↗
        </button>
      </div>

      {tab === "Bugs" ? (
        findings.length > 0 ? (
          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-4">
            {findings.map((finding, index) => (
              <FindingCard
                key={`${finding.title}-${index}`}
                finding={finding}
                copied={copiedIndex === index}
                onOpenBrowser={onOpenBrowser}
                onCopy={() => {
                  void navigator.clipboard
                    ?.writeText(
                      `Fix this QA finding: ${finding.title}\n\n${finding.description}`,
                    )
                    .then(() => setCopiedIndex(index));
                }}
              />
            ))}
            <section className="pt-2">
              <div className="mb-2 text-ui-sm font-medium">Bug replay</div>
              <button
                type="button"
                onClick={onOpenBrowser}
                className="flex aspect-video w-full items-center justify-center rounded-lg border border-border bg-muted/50 text-ui-sm text-muted-foreground hover:bg-muted"
              >
                Open browser replay
              </button>
            </section>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1 flex-col p-5">
            <h2 className="text-ui-lg font-semibold">No findings yet</h2>
            <p className="mt-2 text-ui-sm leading-relaxed text-muted-foreground">
              When the agent reports a bug in this session, its summary and reproduction details
              will appear here.
            </p>
            <div className="mt-6 border-t border-border pt-4">
              <div className="mb-2 text-ui-sm font-medium">Bug replay</div>
              <button
                type="button"
                onClick={onOpenBrowser}
                className="flex aspect-video w-full items-center justify-center rounded-lg border border-border bg-muted/50 text-ui-sm text-muted-foreground hover:bg-muted"
              >
                Open live browser
              </button>
            </div>
          </div>
        )
      ) : (
        <div className="p-5">
          <h2 className="text-ui-lg font-semibold">{tab}</h2>
          <p className="mt-2 text-ui-sm leading-relaxed text-muted-foreground">
            {tab === "Agents"
              ? `${agentCount} agent${agentCount === 1 ? "" : "s"} active in this session.`
              : "Regression cases saved from this session will appear here."}
          </p>
        </div>
      )}
    </aside>
  );
}
