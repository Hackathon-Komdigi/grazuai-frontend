import { describe, expect, it } from "vitest";
import {
  riskAttachmentUrl,
  riskCounts,
  riskCriteria,
  riskFindingLabel,
  riskRunMessage,
  type RiskCriterionResult,
} from "@/lib/risk-assessment-api";

const criterion = (
  criterionId: string,
  findingStatus: RiskCriterionResult["findingStatus"],
): RiskCriterionResult => ({
  criterionId,
  findingStatus,
  riskIndicator: "Perlu ditinjau",
  explanation: "Berdasarkan bukti tersimpan.",
  evidence: [],
  missingInformation: [],
  mitigationObservations: [],
  recommendations: [],
});

describe("tampilan status Penilaian Risiko", () => {
  it("menyediakan lima identitas kriteria dan menghitung status hasil tersimpan", () => {
    expect(riskCriteria.map((item) => item.id)).toEqual([
      "risk_01",
      "risk_02",
      "risk_03",
      "risk_04",
      "risk_05",
    ]);
    expect(
      riskCounts([
        criterion("risk_01", "indikasi_risiko"),
        criterion("risk_02", "bukti_belum_cukup"),
        criterion("risk_05", "tidak_ditemukan_indikasi"),
      ]),
    ).toEqual({ assessed: 3, findings: 1, needsReview: 1 });
  });

  it("tidak menyebut bukti yang belum cukup sebagai aman dan membentuk tautan lampiran use case", () => {
    expect(riskRunMessage()).toBe("Penilaian risiko belum tersedia untuk use case ini.");
    expect(riskRunMessage("processing")).toBe("Penilaian risiko sedang diproses.");
    expect(riskRunMessage("failed")).toBe("Penilaian risiko belum berhasil diselesaikan.");
    expect(riskFindingLabel("bukti_belum_cukup")).toBe("Bukti belum cukup");
    expect(riskAttachmentUrl("use case", "lampiran/1", "download")).toBe(
      "/api/v1/use-cases/use%20case/attachments/lampiran%2F1/download",
    );
  });
});
