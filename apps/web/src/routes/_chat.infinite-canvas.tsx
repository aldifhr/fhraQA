// FILE: _chat.infinite-canvas.tsx
// Purpose: Render Infinite Canvas as its own route surface (`/infinite-canvas`).
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { InfiniteCanvasView } from "~/components/infiniteCanvas/InfiniteCanvasView";

export const Route = createFileRoute("/_chat/infinite-canvas")({
  component: InfiniteCanvasView,
});
