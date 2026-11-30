import type { UseCase } from "@/lib/use-cases";
import { registrationStatusLabels } from "@/lib/use-cases";

export type DashboardMetric<T> = {
  value: T | null;
  source: "api" | "illustrative" | "unavailable";
  period?: string;
};
export const illustrative = <T>(value: T, period?: string): DashboardMetric<T> => ({
  value,
  source: "illustrative",
  ...(period ? { period } : {}),
});
export const fromApi = <T>(value: T): DashboardMetric<T> => ({ value, source: "api" });
export const unavailable = <T>(): DashboardMetric<T> => ({ value: null, source: "unavailable" });

// Aggregate-only display fixtures. They are never used to populate detailed records.
export const nationalIllustration = {
  useCases: 128,
  organizations: 42,
  statuses: [30, 23, 9, 56, 10],
  risk: [65, 40, 23],
  registrationTrend: [13, 16, 18, 19, 26, 36],
  organizationTrend: [3, 4, 4, 6, 7, 9],
  riskAssessments: 86,
  ethicsAssessments: 64,
  redTeamRuns: 31,
  securityFindings: 17,
  complianceEvaluations: 53,
} as const;

export const lifecycle = (
  ["registered", "under_review", "needs_revision", "approved", "rejected"] as const
).map((code) => ({
  code,
  label: registrationStatusLabels[code],
}));

export function recentMonths() {
  const now = new Date();
  return Array.from({ length: 6 }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - 5 + index, 1);
    return {
      year: date.getFullYear(),
      month: date.getMonth(),
      label: date.toLocaleDateString("id-ID", { month: "short" }),
    };
  });
}

const legacyMonths = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

export function monthlyRegistrations(rows: UseCase[]) {
  return recentMonths().map(
    ({ year, month }) =>
      rows.filter((row) => {
        const legacy = /^(\d{1,2}) (Jan|Feb|Mar|Apr|Mei|Jun|Jul|Agu|Sep|Okt|Nov|Des) (\d{4})$/.exec(
          row.date,
        );
        const date = legacy
          ? new Date(Number(legacy[3]), legacyMonths.indexOf(legacy[2] ?? ""), Number(legacy[1]))
          : new Date(row.date);
        return (
          !Number.isNaN(date.getTime()) && date.getFullYear() === year && date.getMonth() === month
        );
      }).length,
  );
}
