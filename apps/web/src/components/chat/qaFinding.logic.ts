export interface QaFinding {
  readonly title: string;
  readonly description: string;
  readonly expected: string;
  readonly actual: string;
  readonly steps: string;
  readonly severity: string;
  readonly environment: string;
  readonly evidence: string;
}

const SECTION_NAMES =
  "description|expected result|expected|actual result|actual|steps to reproduce|reproduction steps|steps|severity|environment|evidence";

function readSection(text: string, name: string): string {
  const found = new RegExp(
    `(?:^|\\n)\\s*(?:#{1,4}\\s*)?(?:${name})\\s*[:#-]?\\s*([\\s\\S]*?)(?=\\n\\s*(?:#{1,4}\\s*)?(?:${SECTION_NAMES})\\s*[:#-]?|$)`,
    "im",
  ).exec(text);
  return found?.[1]?.trim() ?? "";
}

interface ReportStart {
  readonly index: number;
  readonly end: number;
  readonly title: string;
}

function findReportStarts(text: string): ReportStart[] {
  const starts: ReportStart[] = [];
  const heading = /(?:^|\n)[ \t]*#{1,4}[ \t]*(?:bug report|findings?|bugs?)[ \t]*[:#-]?[ \t]*(?![-\w])(?:\n[ \t]*)?([^\n]*)/gim;
  for (const match of text.matchAll(heading)) {
    const title = match[1]?.trim() ?? "";
    if (title) starts.push({ index: match.index ?? 0, end: match.index! + match[0].length, title });
  }
  const bugId = /(?:^|\n)[ \t]*(?:#{1,4}[ \t]*)?(BUG-[a-z0-9-]+)[ \t]*[:—-]?[ \t]*([^\n]*)/gim;
  for (const match of text.matchAll(bugId)) {
    const title = [match[1], match[2]?.trim()].filter(Boolean).join(" ");
    if (title) starts.push({ index: match.index ?? 0, end: match.index! + match[0].length, title });
  }
  return starts.sort((a, b) => a.index - b.index);
}

/**
 * Find defect reports in the transcript, newest reply first. A reply that
 * explicitly says "No findings" contributes nothing, and repeated reports are
 * only listed once.
 */
export function extractQaFindings(messages: readonly string[]): QaFinding[] {
  const findings: QaFinding[] = [];
  const seen = new Set<string>();
  for (const message of [...messages].reverse()) {
    const starts = findReportStarts(message);
    if (starts.length === 0) continue;
    for (const [position, start] of starts.entries()) {
      const end = starts[position + 1]?.index ?? message.length;
      const body = message.slice(start.end, end);
      const key = start.title.toLowerCase().replace(/\s+/g, " ");
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push({
        title: start.title,
        description: readSection(body, "description") || body.trim().slice(0, 600),
        expected: readSection(body, "expected result|expected"),
        actual: readSection(body, "actual result|actual"),
        steps: readSection(body, "steps to reproduce|reproduction steps|steps"),
        severity: readSection(body, "severity"),
        environment: readSection(body, "environment"),
        evidence: readSection(body, "evidence"),
      });
    }
  }
  return findings;
}

/** Most recent finding, kept for callers that only need one row. */
export function extractQaFinding(messages: readonly string[]): QaFinding | null {
  return extractQaFindings(messages)[0] ?? null;
}
