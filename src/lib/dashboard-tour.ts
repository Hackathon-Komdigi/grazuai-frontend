import { grazuRequest } from "./grazu-api";

export interface DashboardTourStatus {
  status: "not_started" | "in_progress" | "completed" | "skipped";
  version: number;
  completedAt: string | null;
  eligible: boolean;
}

export function getDashboardTourStatus() {
  return grazuRequest<DashboardTourStatus>("/me/dashboard-tour");
}

export function endDashboardTour(status: "completed" | "skipped") {
  return grazuRequest<DashboardTourStatus>("/me/dashboard-tour", {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}
