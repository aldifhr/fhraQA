// FILE: _chat.knowledge-graph.tsx
// Purpose: Render Knowledge Graph as its own route surface (`/knowledge-graph`).
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { KnowledgeGraphView } from "~/components/knowledgeGraph/KnowledgeGraphView";

export const Route = createFileRoute("/_chat/knowledge-graph")({
  component: KnowledgeGraphView,
});
