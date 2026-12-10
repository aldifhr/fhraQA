import { createFileRoute } from "@tanstack/react-router";

import { SchedulesView } from "~/components/schedules/SchedulesView";

export const Route = createFileRoute("/_chat/schedules")({ component: SchedulesView });
