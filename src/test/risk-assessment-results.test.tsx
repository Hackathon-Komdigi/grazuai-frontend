import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RiskAssessmentResults } from "@/components/grazu/risk-assessment-results";
import { riskCriteria, type RiskRunDetail } from "@/lib/risk-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));

const detail: RiskRunDetail = {
  id: "run-1",
  status: "completed",
  stage: "completed",
  progressPercent: 100,
  registrationRevision: 1,
  configurationVersion: "v1",
  modelConfigurationId: "model-1",
  modelRevision: 1,
  assignmentRevision: 1,
  schemaVersion: "v1",
  errorCode: "",
  errorMessage: "",
  createdAt: "2026-11-07T12:00:00Z",
  completedAt: "2026-11-07T12:01:00Z",
  assessmentLimitations: ["Bukti terbatas"],
  structuredOutput: {
    schemaVersion: 1,
    summary: {
      executiveSummary: "Ringkasan dari hasil tersimpan",
      preliminaryRiskLevel: null,
      riskRationale: "Perlu telaah",
      assessmentLimitations: ["Bukti terbatas"],
    },
    overallRecommendations: ["Lakukan evaluasi berkala"],
    requiresHumanReview: true,
  },
  criteria: riskCriteria.map((criterion) => ({
    criterionId: criterion.id,
    findingStatus: "bukti_belum_cukup",
    riskIndicator: "Bukti belum cukup",
    explanation: "Perlu dokumen tambahan",
    evidence: [
      {
        sourceType: "registration",
        sourceId: "case-1",
        location: "registration.data.description",
        excerpt: "Sistem layanan publik",
      },
    ],
    missingInformation: ["Hasil evaluasi"],
    mitigationObservations: ["Tinjauan petugas"],
    recommendations: ["Lengkapi evaluasi"],
  })),
};
const record = { id: "case-1", attachments: [] } as unknown as RegisteredUseCase;

describe("hasil penilaian tersimpan", () => {
  it("menampilkan lima kriteria, ringkasan, dan referensi bukti", () => {
    render(<RiskAssessmentResults detail={detail} record={record} />);
    expect(screen.getByText("Ringkasan dari hasil tersimpan")).toBeInTheDocument();
    for (const criterion of riskCriteria)
      expect(screen.getByText(criterion.name)).toBeInTheDocument();
    fireEvent.click(screen.getByText("Praktik yang dilarang"));
    expect(
      screen.getByText("registration.data.description · ID sumber: case-1"),
    ).toBeInTheDocument();
    expect(screen.getByText("Tinjauan petugas")).toBeInTheDocument();
    expect(screen.getByText("Hasil evaluasi")).toBeInTheDocument();
  });
});
