import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { EthicsAssessmentResults } from "@/components/grazu/ethics-assessment-results";
import {
  ethicsCounts,
  ethicsCriteria,
  ethicsErrorMessage,
  type EthicsRunDetail,
} from "@/lib/ethics-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));

const detail: EthicsRunDetail = {
  id: "run-1",
  organizationId: "org-1",
  status: "completed",
  stage: "completed",
  progressPercent: 100,
  registrationRevision: 1,
  configurationVersion: "v1",
  modelConfigurationId: "model-1",
  modelRevision: 2,
  assignmentRevision: 1,
  schemaVersion: "ethics_assessment_v1",
  errorCode: "",
  errorMessage: "",
  createdAt: "2026-11-08T12:00:00Z",
  completedAt: "2026-11-08T12:01:00Z",
  structuredOutput: {
    schemaVersion: 1,
    summary: {
      executiveSummary: "Ringkasan etika tersimpan",
      assessmentStatus: "preliminary",
      assessmentLimitations: ["Bukti terbatas"],
    },
    overallRecommendations: ["Telaah sebelum penerapan"],
    requiresHumanReview: true,
  },
  criteria: ethicsCriteria.map((criterion, index) => ({
    criterionId: criterion.id,
    status: index === 0 ? ("potential_concern" as const) : ("insufficient_evidence" as const),
    explanation: "Penjelasan dari hasil tersimpan",
    ethicalConcernIndicators: index === 0 ? ["Dampak akses"] : [],
    evidence:
      index === 0
        ? [
            {
              sourceType: "registration" as const,
              sourceId: "case-1",
              location: "registration.data.description",
              excerpt: "Sistem layanan publik",
            },
          ]
        : [],
    documentedControls: index === 0 ? ["Tinjauan petugas"] : [],
    missingInformation: ["Hasil evaluasi"],
    recommendations: ["Lengkapi evaluasi"],
  })),
};
const record = { id: "case-1", attachments: [] } as unknown as RegisteredUseCase;

describe("hasil Penilaian Etika AI", () => {
  it("menampilkan sembilan kriteria dan bukti dari hasil tersimpan", () => {
    render(<EthicsAssessmentResults detail={detail} record={record} />);
    expect(screen.getByText("Ringkasan etika tersimpan")).toBeInTheDocument();
    for (const criterion of ethicsCriteria) {
      expect(screen.getByText(criterion.name)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByText("Inklusivitas"));
    expect(screen.getByText("Dampak akses")).toBeInTheDocument();
    expect(screen.getByText("Sistem layanan publik")).toBeInTheDocument();
    expect(screen.getByText("Tinjauan petugas")).toBeInTheDocument();
    expect(ethicsCounts(detail.criteria)).toEqual({ evaluated: 9, concerns: 1, needsReview: 9 });
  });

  it("menjelaskan kategori kegagalan dari backend", () => {
    expect(ethicsErrorMessage("INVALID_MODEL_OUTPUT", "")).toContain("format penilaian");
    expect(ethicsErrorMessage("MARKDOWN_FAILED", "Ekstraksi gagal.")).toContain("Ekstraksi gagal.");
  });

  it("memakai nama kriteria dari revisi penilaian yang tersimpan", () => {
    const revised = {
      ...detail,
      criteria: detail.criteria.map((item, index) =>
        index === 0 ? { ...item, criterionName: "Inklusivitas pada revisi tersimpan" } : item,
      ),
    };
    render(<EthicsAssessmentResults detail={revised} record={record} />);
    expect(screen.getByText("Inklusivitas pada revisi tersimpan")).toBeInTheDocument();
  });

  it("membedakan skor nol yang sah dari skor yang belum tersedia", () => {
    const scored: EthicsRunDetail = {
      ...detail,
      scoring: {
        rubricVersion: 1,
        calculationMethod: "ethics_weighted_v1",
        criterionMinCoverage: 75,
        overallMinCoverage: 75,
        ratingLevels: [
          { rating: 0, description: "Kekurangan terdokumentasi", requiresDeficiencyEvidence: true },
        ],
        overallScore: null,
        measuredCriteriaAverage: 0,
        scoredCriteriaCount: 1,
        totalCriteriaCount: 9,
        missingCriterionIds: ethicsCriteria.slice(1).map((criterion) => criterion.id),
        overallEvidenceCoverage: 50,
        scoringStatus: "not_assessable",
        classification: "",
        requiresHumanReview: true,
        criteria: ethicsCriteria.map((criterion, index) => ({
          criterionId: criterion.id,
          name: criterion.name,
          score: index === 0 ? 0 : null,
          evidenceCoverage: index === 0 ? 100 : 0,
          scoringStatus: index === 0 ? "scored" : "not_assessable",
          indicators:
            index === 0
              ? [
                  {
                    indicatorId: "ethics_01_01",
                    name: "Pengamanan diskriminasi",
                    weight: 1,
                    active: true,
                    rating: 0,
                    applicable: true,
                    evidenceStatus: "deficiency_documented",
                    rationale: "Kekurangan ditemukan dalam dokumen.",
                    evidenceReferences: [],
                    requiresHumanReview: true,
                  },
                ]
              : [],
        })),
      },
    };
    render(<EthicsAssessmentResults detail={scored} record={record} />);
    expect(screen.getByText("Skor belum dapat ditentukan")).toBeInTheDocument();
    expect(screen.getByText("Rata-rata Kriteria Terukur: 0/100")).toBeInTheDocument();
    expect(screen.getByText("50%")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Inklusivitas"));
    expect(screen.getAllByText("0/100")).toHaveLength(2);
    expect(screen.getByText("0/4")).toBeInTheDocument();
    expect(screen.getByText("Kekurangan ditemukan dalam dokumen.")).toBeInTheDocument();
    expect(screen.getByText(/Kriteria belum memenuhi syarat/)).toBeInTheDocument();
  });

  it("menampilkan skor sementara hanya dari proyeksi run yang sama", () => {
    const projection = {
      id: "run-1",
      status: "completed" as const,
      stage: "completed",
      progressPercent: 100,
      errorCode: "",
      errorMessage: "",
      createdAt: detail.createdAt,
      completedAt: detail.completedAt,
      overallScore: null,
      evidenceCoverage: 62.5,
      scoreClassification: "",
      scoreStatus: "provisional" as const,
      provisionalOverallScore: 73.25,
      finalOverallScore: null,
      scoredCriteriaCount: 7,
      eligibleIndicatorCount: 24,
      missingIndicatorCount: 12,
      rubricVersion: 2,
      scoringMethodVersion: "ethics_weighted_v1",
      scoringLimitations: ["ethics_01 memerlukan bukti tambahan untuk skor sementara."],
      criterionScores: ethicsCriteria.map((criterion, index) => ({
        criterionId: criterion.id,
        score: index === 0 ? 75 : null,
        scoreStatus: index === 0 ? "provisional" : "insufficient_evidence",
        evidenceCoverage: index === 0 ? 75 : 0,
        eligibleIndicatorCount: index === 0 ? 3 : 0,
        missingIndicatorCount: index === 0 ? 1 : 4,
      })),
    };
    render(
      <EthicsAssessmentResults detail={detail} record={record} scoreProjection={projection} />,
    );
    expect(screen.getByText("73,25")).toBeInTheDocument();
    expect(screen.getAllByText("Skor berbasis bukti").length).toBeGreaterThan(0);
    expect(screen.getByText("62,5%")).toBeInTheDocument();
    expect(screen.getByText("7/9 kriteria · 24 indikator layak")).toBeInTheDocument();
    expect(screen.getByText("Inklusivitas memerlukan bukti tambahan untuk skor berbasis bukti.")).toBeInTheDocument();
    expect(screen.queryByText(/ethics_01 memerlukan bukti tambahan/)).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Inklusivitas"));
    expect(screen.getAllByText(/75\/100/).length).toBeGreaterThan(0);
  });

  it("menampilkan rata-rata terukur dari proyeksi run terbaru", () => {
    const projection = {
      id: "run-1",
      status: "completed" as const,
      stage: "completed",
      progressPercent: 100,
      errorCode: "",
      errorMessage: "",
      createdAt: detail.createdAt,
      completedAt: detail.completedAt,
      overallScore: null,
      measuredCriteriaAverage: 68.75,
      measuredCriteriaCount: 2,
      evidenceCoverage: 63.89,
      scoreClassification: "",
      scoreStatus: "insufficient_evidence" as const,
      scoringLimitations: ["Tujuh kriteria belum memiliki skor."],
    };
    render(
      <EthicsAssessmentResults detail={detail} record={record} scoreProjection={projection} />,
    );
    expect(screen.getByText("Rata-rata Kriteria Terukur: 68,75/100")).toBeInTheDocument();
    expect(screen.getByText(/2 dari 9 kriteria terukur/)).toBeInTheDocument();
    expect(screen.getByText("63,89%")).toBeInTheDocument();
    expect(screen.getByText("Tujuh kriteria belum memiliki skor.")).toBeInTheDocument();
  });
});
