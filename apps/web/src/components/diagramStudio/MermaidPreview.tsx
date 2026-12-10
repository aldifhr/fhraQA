// FILE: MermaidPreview.tsx
// Purpose: Renders Mermaid source to SVG with a debounce, reporting syntax errors
//          instead of a broken canvas.
// Layer: Diagram Studio UI
// Exports: MermaidPreview

import mermaid from "mermaid";
import { useEffect, useState } from "react";

import { useTranslation } from "~/i18n";

mermaid.initialize({
  startOnLoad: false,
  securityLevel: "strict",
  theme: "default",
  fontFamily: "inherit",
});

let renderSequence = 0;

export function MermaidPreview({
  source,
  onRendered,
}: {
  source: string;
  onRendered: (svg: string | null) => void;
}) {
  const { t } = useTranslation();
  const [svg, setSvg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const id = `fhra-mermaid-${++renderSequence}`;
    const timer = window.setTimeout(() => {
      void mermaid
        .render(id, source)
        .then((result) => {
          if (cancelled) return;
          setSvg(result.svg);
          setError(null);
          onRendered(result.svg);
        })
        .catch((cause: unknown) => {
          if (cancelled) return;
          setSvg(null);
          setError(cause instanceof Error ? cause.message : String(cause));
          onRendered(null);
        });
    }, 180);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [source, onRendered]);

  if (error !== null) {
    return (
      <div className="rounded-lg border border-[color:var(--color-border)] bg-[var(--color-background-surface-secondary)] p-4">
        <p className="text-ui-sm font-medium text-[var(--color-text-danger)]">
          {t("workspace:diagramStudio_syntaxError")}
        </p>
        <pre className="mt-2 overflow-x-auto text-ui-xs whitespace-pre-wrap text-muted-foreground">
          {error}
        </pre>
      </div>
    );
  }

  if (svg === null) {
    return (
      <p className="p-4 text-ui-sm text-muted-foreground">
        {t("workspace:diagramStudio_rendering")}
      </p>
    );
  }

  return (
    <div
      className="flex items-center justify-center overflow-auto p-4 [&_svg]:h-auto [&_svg]:max-w-full"
      // Mermaid output is sanitized by securityLevel "strict".
      dangerouslySetInnerHTML={{ __html: svg }}
    />
  );
}
