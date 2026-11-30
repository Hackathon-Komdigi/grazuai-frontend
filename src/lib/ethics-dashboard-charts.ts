import { ethicsScoreHue, type EthicsOverview } from "@/lib/ethics-assessment-api";

export type CriterionSort = "findings" | "highest_score" | "lowest_score";
export type CriterionMetric = EthicsOverview["criteria"][number];

export function selectDashboardScore(summary: EthicsOverview["scoreSummary"]) {
  if (
    summary.averageScore !== null &&
    (summary.finalAssessmentCount ?? summary.eligibleAssessmentCount) > 0
  ) {
    return {
      value: summary.averageScore,
      kind: "final" as const,
      assessmentCount: summary.finalAssessmentCount ?? summary.eligibleAssessmentCount,
    };
  }
  if (summary.averageProvisionalScore != null && (summary.provisionalAssessmentCount ?? 0) > 0) {
    return {
      value: summary.averageProvisionalScore,
      kind: "provisional" as const,
      assessmentCount: summary.provisionalAssessmentCount ?? 0,
    };
  }
  if (summary.averageMeasuredCriteria != null && (summary.measuredAssessmentCount ?? 0) > 0) {
    return {
      value: summary.averageMeasuredCriteria,
      kind: "measured" as const,
      assessmentCount: summary.measuredAssessmentCount ?? 0,
    };
  }
  return { value: null, kind: "unavailable" as const, assessmentCount: 0 };
}

export function criterionDisplayScore(item: CriterionMetric) {
  if (item.averageScore !== null) {
    return { value: item.averageScore, status: "final" as const, count: item.eligibleCount };
  }
  if (item.averageProvisionalScore !== null && item.averageProvisionalScore !== undefined) {
    return {
      value: item.averageProvisionalScore,
      status: "provisional" as const,
      count: item.provisionalEligibleCount ?? 0,
    };
  }
  return { value: null, status: "unavailable" as const, count: 0 };
}

export function scoreChartColor(score: number) {
  return `hsl(${ethicsScoreHue(score)} 72% 42%)`;
}

export function sortEthicsCriteria(criteria: CriterionMetric[], sort: CriterionSort) {
  return [...criteria].sort((a, b) => {
    if (sort === "findings") {
      return b.findingCount - a.findingCount || a.criterionId.localeCompare(b.criterionId);
    }
    const aScore = criterionDisplayScore(a).value;
    const bScore = criterionDisplayScore(b).value;
    if (aScore === null) return bScore === null ? a.criterionId.localeCompare(b.criterionId) : 1;
    if (bScore === null) return -1;
    return (
      (sort === "highest_score" ? bScore - aScore : aScore - bScore) ||
      a.criterionId.localeCompare(b.criterionId)
    );
  });
}

export function ethicsChartData(criteria: CriterionMetric[], sort: CriterionSort) {
  const ordered = sortEthicsCriteria(criteria, sort);
  const scoreMode = sort !== "findings";
  return {
    ordered,
    ranked: (scoreMode
      ? ordered.filter((item) => criterionDisplayScore(item).value !== null)
      : ordered
    ).map((item) => ({ ...item, displayScore: criterionDisplayScore(item).value })),
    unavailable: scoreMode
      ? ordered.filter((item) => criterionDisplayScore(item).value === null)
      : [],
    axisDomain: scoreMode
      ? ([0, 100] as const)
      : ([0, Math.max(1, ...ordered.map((item) => item.findingCount))] as const),
    scoreMode,
  };
}
