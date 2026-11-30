import { describe, expect, it } from "vitest";
import {
  ethicsChartData,
  scoreChartColor,
  selectDashboardScore,
  sortEthicsCriteria,
} from "@/lib/ethics-dashboard-charts";
import type { EthicsOverview } from "@/lib/ethics-assessment-api";

type Criterion = EthicsOverview["criteria"][number];
const criterion = (
  criterionId: string,
  findingCount: number,
  averageScore: number | null,
): Criterion => ({
  criterionId,
  name: criterionId,
  assessedUseCases: 1,
  findingCount,
  potentialConcernCount: 0,
  insufficientEvidenceCount: 0,
  documentedSafeguardsCount: 0,
  averageScore,
  evidenceCoverage: null,
  eligibleCount: averageScore === null ? 0 : 1,
  coverageCount: 1,
});
const criteria = [
  criterion("ethics_01", 125, 72),
  criterion("ethics_02", 3, null),
  criterion("ethics_03", 15, 0),
  criterion("ethics_04", 1, 91),
];

describe("data grafik etika", () => {
  it("mengurutkan temuan dan memakai skala jumlah temuan yang sebenarnya", () => {
    const chart = ethicsChartData(criteria, "findings");
    expect(chart.ranked.map((item) => item.criterionId)).toEqual([
      "ethics_01",
      "ethics_03",
      "ethics_02",
      "ethics_04",
    ]);
    expect(chart.axisDomain).toEqual([0, 125]);
    expect(chart.unavailable).toHaveLength(0);
  });

  it("mengurutkan skor sah dua arah pada skala 0–100 dan memisahkan skor kosong", () => {
    expect(
      ethicsChartData(criteria, "highest_score").ranked.map((item) => item.averageScore),
    ).toEqual([91, 72, 0]);
    const lowest = ethicsChartData(criteria, "lowest_score");
    expect(lowest.ranked.map((item) => item.averageScore)).toEqual([0, 72, 91]);
    expect(lowest.axisDomain).toEqual([0, 100]);
    expect(lowest.unavailable.map((item) => item.criterionId)).toEqual(["ethics_02"]);
    expect(sortEthicsCriteria(criteria, "lowest_score").at(-1)?.averageScore).toBeNull();
  });

  it("memakai gradasi merah ke hijau yang sama untuk setiap skor", () => {
    expect(scoreChartColor(0)).not.toBe(scoreChartColor(50));
    expect(scoreChartColor(50)).not.toBe(scoreChartColor(100));
    expect(scoreChartColor(0)).toContain("hsl(0 ");
    expect(scoreChartColor(100)).toContain("hsl(145 ");
  });

  it("memakai skor sementara ketika skor final kriteria belum tersedia", () => {
    const partial = [
      {
        ...criterion("ethics_01", 2, null),
        averageProvisionalScore: 68,
        provisionalEligibleCount: 1,
      },
      criterion("ethics_02", 1, null),
      criterion("ethics_03", 0, 81),
    ];
    const highest = ethicsChartData(partial, "highest_score");
    expect(highest.ranked.map((item) => item.displayScore)).toEqual([81, 68]);
    expect(highest.unavailable.map((item) => item.criterionId)).toEqual(["ethics_02"]);
    expect(
      ethicsChartData(partial, "lowest_score").ranked.map((item) => item.displayScore),
    ).toEqual([68, 81]);
  });

  it("memprioritaskan skor final, sementara, lalu rata-rata kriteria terukur", () => {
    const summary = {
      averageScore: 0,
      finalAssessmentCount: 1,
      eligibleAssessmentCount: 1,
      averageProvisionalScore: 72,
      provisionalAssessmentCount: 1,
      averageMeasuredCriteria: 68.75,
      measuredAssessmentCount: 1,
      averageEvidenceCoverage: 60,
      coverageAssessmentCount: 2,
      incompleteAssessmentCount: 1,
      criteriaNeedingAttention: 0,
    };
    expect(selectDashboardScore(summary)).toEqual({
      value: 0,
      kind: "final",
      assessmentCount: 1,
    });
    expect(selectDashboardScore({ ...summary, averageScore: null })).toEqual({
      value: 72,
      kind: "provisional",
      assessmentCount: 1,
    });
    expect(
      selectDashboardScore({
        ...summary,
        averageScore: null,
        averageProvisionalScore: null,
      }),
    ).toEqual({ value: 68.75, kind: "measured", assessmentCount: 1 });
    expect(
      selectDashboardScore({
        ...summary,
        averageScore: null,
        averageProvisionalScore: null,
        averageMeasuredCriteria: null,
      }),
    ).toEqual({ value: null, kind: "unavailable", assessmentCount: 0 });
  });
});
