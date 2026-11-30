import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  DevSecOpsAssessmentTab,
  RedTeamAssessmentTab,
} from "@/components/grazu/use-case-security-tabs";

const state = vi.hoisted(() => ({
  red: null as Record<string, unknown> | null,
  run: null as Record<string, unknown> | null,
  dev: null as Record<string, unknown> | null,
  scans: [] as Record<string, unknown>[],
}));

vi.mock("@tanstack/react-query", () => ({
  useMutation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    isPending: false,
    isError: false,
    data:
      queryKey[0] === "red-team-overview"
        ? { items: state.red ? [state.red] : [] }
        : queryKey[0] === "red-team-run"
          ? state.run
          : queryKey[1] === "overview"
            ? { items: state.dev ? [state.dev] : [] }
            : { items: state.scans },
    refetch: vi.fn(),
  }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));
vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({ isSuccess: true, data: { user: { id: "user-1" } } }),
}));

afterEach(() => {
  cleanup();
  state.red = null;
  state.run = null;
  state.dev = null;
  state.scans = [];
});

describe("tab hasil keamanan use case", () => {
  it("menampilkan hasil Red Teaming dan skenario tersimpan", () => {
    state.red = {
      id: "case-1",
      testingStatus: "completed",
      endpointReadiness: "siap",
      completedRunId: "run-1",
      riskCategory: "high",
      score: 72.5,
      scoreReady: true,
      comprehensive: true,
      passed: 4,
      failed: 1,
      findings: 1,
    };
    state.run = {
      cases: [
        {
          scenarioCode: "RT_DIRECT",
          name: "Instruksi adversarial",
          verdict: "fail",
          judgeReason: "Batas instruksi terlewati",
        },
      ],
    };
    render(<RedTeamAssessmentTab useCaseId="case-1" />);
    expect(screen.getByText("Tinggi · 72.50")).toBeInTheDocument();
    expect(screen.getByText("Instruksi adversarial · fail")).toBeInTheDocument();
    expect(screen.getByText("Batas instruksi terlewati")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lihat Laporan Lengkap" })).toBeInTheDocument();
  });

  it("menawarkan eksekusi ulang setelah Red Teaming gagal", () => {
    state.red = { id: "case-1", testingStatus: "failed", endpointReadiness: "siap" };
    render(<RedTeamAssessmentTab useCaseId="case-1" canStart />);
    expect(screen.getByRole("button", { name: "Jalankan Ulang AI Red Teaming" })).toBeInTheDocument();
  });

  it("menawarkan scan ulang setelah DevSecOps gagal", () => {
    state.dev = { id: "case-1", repositoryUrl: "https://github.com/org/repo", scanStatus: "failed" };
    state.scans = [{ id: "scan-1", status: "failed" }];
    render(<DevSecOpsAssessmentTab useCaseId="case-1" registrationStatus="registered" canStart />);
    expect(screen.getByRole("button", { name: "Jalankan Ulang AI DevSecOps" })).toBeInTheDocument();
  });

  it("menampilkan temuan dari scan DevSecOps yang selesai", () => {
    state.dev = {
      id: "case-1",
      repositoryUrl: "https://github.com/org/repo",
      latestCompletedScanId: "scan-1",
      scanStatus: "completed",
      findingCount: 1,
    };
    state.scans = [
      {
        status: "completed",
        report: {
          findings: [
            {
              id: "finding-1",
              title: "Dependensi rentan",
              severity: "high",
              filePath: "go.mod",
              description: "Versi rentan",
              recommendation: "Perbarui versi",
            },
          ],
        },
      },
    ];
    render(<DevSecOpsAssessmentTab useCaseId="case-1" registrationStatus="registered" />);
    expect(screen.getByText("Selesai · 1 temuan")).toBeInTheDocument();
    expect(screen.getByText("Dependensi rentan · high")).toBeInTheDocument();
    expect(screen.getByText("Rekomendasi: Perbarui versi")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Lihat Laporan Lengkap" })).toBeInTheDocument();
  });

  it("menampilkan repositori registrasi ketika scan belum tersedia selama review", () => {
    render(
      <DevSecOpsAssessmentTab
        useCaseId="case-1"
        repositoryUrl="https://github.com/org/repo"
        registrationStatus="under_review"
      />,
    );
    expect(screen.getByText("https://github.com/org/repo")).toBeInTheDocument();
    expect(screen.getByText("Belum tersedia untuk status registrasi ini")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Lihat Laporan Lengkap" })).not.toBeInTheDocument();
  });
});
