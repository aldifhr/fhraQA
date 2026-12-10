// FILE: _chat.diagram-studio.tsx
// Purpose: Render Diagram Studio as its own route surface (`/diagram-studio`).
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { DiagramStudioView } from "~/components/diagramStudio/DiagramStudioView";

export const Route = createFileRoute("/_chat/diagram-studio")({
  component: DiagramStudioView,
});
