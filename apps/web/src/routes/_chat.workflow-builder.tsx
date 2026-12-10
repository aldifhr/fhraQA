// FILE: _chat.workflow-builder.tsx
// Purpose: Render Workflow Builder as its own route surface (`/workflow-builder`).
// Layer: Route
// Exports: Route

import { createFileRoute } from "@tanstack/react-router";

import { WorkflowBuilderView } from "~/components/workflowBuilder/WorkflowBuilderView";

export const Route = createFileRoute("/_chat/workflow-builder")({
  component: WorkflowBuilderView,
});
