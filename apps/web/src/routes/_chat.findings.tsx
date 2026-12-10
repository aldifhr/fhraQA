import { createFileRoute } from "@tanstack/react-router";

import { FindingsView } from "~/components/findings/FindingsView";

export const Route = createFileRoute("/_chat/findings")({ component: FindingsView });
