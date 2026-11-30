import { describe, expect, it } from "vitest";
import {
  assessedRisk,
  assessedEthics,
  assessedRedTeam,
  assessedDevSecOps,
} from "@/lib/use-case-assessment-summary";
import type { RiskDashboardItem } from "@/lib/risk-assessment-api";
import type { EthicsOverviewItem } from "@/lib/ethics-assessment-api";
import type { RedTeamOverviewItem } from "@/lib/red-teaming-api";
import type { DevSecOpsUseCase } from "@/lib/devsecops-api";

describe("kesimpulan asesmen pada registri use case", () => {
  it("menampilkan klasifikasi penilaian risiko, bukan deklarasi registrasi", () => {
    const item = { latest: { status: "completed", riskLevel: "high" } } as RiskDashboardItem;
    expect(assessedRisk(item)).toBe("Tinggi");
    expect(assessedRisk()).toBe("Belum Dinilai");
  });

  it("membedakan skor etika final, provisional, dan bukti yang belum cukup", () => {
    const item = {
      latest: { status: "completed", scoreStatus: "final", finalOverallScore: 72.5 },
    } as EthicsOverviewItem;
    expect(assessedEthics(item)).toBe("72,5/100");
    item.latest!.scoreStatus = "provisional";
    item.latest!.provisionalOverallScore = 61;
    expect(assessedEthics(item)).toBe("61/100");
    item.latest!.scoreStatus = "insufficient_evidence";
    expect(assessedEthics(item)).toBe("Skor belum dapat ditentukan");
  });

  it("menampilkan hasil Red Teaming dan DevSecOps hanya dari run selesai", () => {
    const red = {
      completedRunId: "run-1",
      riskCategory: "medium",
      score: 0.75,
      comprehensive: false,
    } as RedTeamOverviewItem;
    expect(assessedRedTeam(red)).toBe("Sedang · 0.75 · parsial");
    const dev = { latestCompletedScanId: "scan-1", findingCount: 3 } as DevSecOpsUseCase;
    expect(assessedDevSecOps(dev)).toBe("Selesai · 3 temuan");
    expect(assessedDevSecOps()).toBe("Belum dipindai");
  });
});
