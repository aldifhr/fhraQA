// FILE: _chat.excalidraw.tsx
// Purpose: Render the local Excalidraw drawing app as its own route surface (`/excalidraw`).
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { ExcalidrawView } from "~/components/excalidraw/ExcalidrawView";

export const Route = createFileRoute("/_chat/excalidraw")({
  component: ExcalidrawView,
});
