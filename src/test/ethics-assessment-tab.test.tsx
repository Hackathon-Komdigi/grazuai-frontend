import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EthicsAssessmentTab } from "@/components/grazu/ethics-assessment-tab";
import type {
  EthicsOverviewItem,
  EthicsRunDetail,
  EthicsRunSummary,
} from "@/lib/ethics-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

const data = vi.hoisted(() => ({
  runs: [] as EthicsRunSummary[],
  detail: null as EthicsRunDetail | null,
  projection: null as EthicsOverviewItem["latest"],
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    isPending: false,
    isError: false,
    data:
      queryKey[0] === "ethics-runs"
        ? { runs: data.runs }
        : queryKey[0] === "ethics-overview"
          ? { items: [{ id: "case-1", latest: data.projection }] }
          : data.detail,
    refetch: vi.fn(),
  }),
  useMutation: () => ({ mutate: vi.fn(), isPending: false, isError: false }),
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => <a href="#">{children}</a>,
}));
vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({ isSuccess: true, data: { user: { id: "user-1" } } }),
}));
vi.mock("@/components/grazu/ethics-assessment-results", () => ({
  EthicsAssessmentResults: ({
    detail,
    scoreProjection,
  }: {
    detail: EthicsRunDetail;
    scoreProjection: EthicsOverviewItem["latest"];
  }) => (
    <p>
      Hasil tersimpan {detail.id}
      {scoreProjection && ` · Proyeksi ${scoreProjection.id}`}
    </p>
  ),
}));

const record = {
  id: "case-1",
  title: "Produk Uji",
  organizationName: "Organisasi Uji",
  registrationStatus: "registered",
  data: { description: "Deskripsi tersimpan" },
  canEdit: true,
} as RegisteredUseCase;

function run(id: string, status: EthicsRunSummary["status"]): EthicsRunSummary {
  return {
    id,
    status,
    stage: status === "queued" ? "queued" : status,
    progressPercent: status === "queued" ? 42 : 100,
    registrationRevision: 1,
    configurationVersion: "v1",
    modelConfigurationId: "model-1",
    modelRevision: 2,
    assignmentRevision: 3,
    schemaVersion: "ethics_assessment_v1",
    errorCode: status === "failed" ? "INVALID_MODEL_OUTPUT" : "",
    errorMessage: "",
    createdAt: "2026-11-08T12:00:00Z",
    completedAt: status === "completed" ? "2026-11-08T12:01:00Z" : null,
    criteriaCount: status === "completed" ? 9 : 0,
    concernsCount: status === "completed" ? 2 : 0,
    needsReviewCount: status === "completed" ? 3 : 0,
    executiveSummary: status === "completed" ? "Ringkasan hasil tersimpan." : "",
  };
}

beforeEach(() => {
  data.runs = [];
  data.detail = null;
  data.projection = null;
});

describe("dasbor Penilaian Etika AI", () => {
  it("menawarkan penilaian ulang untuk hasil selesai atau gagal, termasuk use case disetujui", () => {
    data.runs = [run("completed-1", "completed")];
    const view = render(<EthicsAssessmentTab record={{ ...record, registrationStatus: "approved" }} />);
    expect(screen.getByRole("button", { name: "Jalankan Ulang Penilaian Etika" })).toBeInTheDocument();
    data.runs = [run("failed-2", "failed")];
    view.rerender(<EthicsAssessmentTab record={record} />);
    expect(screen.getByRole("button", { name: "Jalankan Ulang Penilaian Etika" })).toBeInTheDocument();
  });

  it("menampilkan progres antrean dari backend tanpa hasil rekaan", () => {
    data.runs = [run("pending-1", "queued")];
    render(<EthicsAssessmentTab record={record} />);
    expect(screen.getByText("42% · Dalam antrean")).toBeInTheDocument();
    expect(screen.queryByText(/Hasil tersimpan/)).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Unduh Laporan Etika AI" }),
    ).not.toBeInTheDocument();
  });

  it("menampilkan kegagalan terbaru dan menyediakan hasil historis melalui riwayat", () => {
    data.runs = [run("failed-2", "failed"), run("completed-1", "completed")];
    data.detail = {
      ...run("completed-1", "completed"),
      organizationId: "org-1",
      criteria: [],
      structuredOutput: null,
    };
    render(<EthicsAssessmentTab record={record} />);
    expect(screen.getByText("Hasil model tidak memenuhi format penilaian.")).toBeInTheDocument();
    expect(screen.getByText("Hasil tersimpan completed-1")).toBeInTheDocument();
    expect(screen.getAllByText("Ringkasan hasil tersimpan.")).toHaveLength(1);
    expect(screen.getAllByText("Lihat penilaian")).toHaveLength(2);
    expect(screen.queryByRole("link", { name: "Lihat detail" })).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unduh Laporan Etika AI" })).toBeInTheDocument();
  });

  it("menampilkan hasil historis yang dipilih dan menyediakan PDF untuk run tersebut", () => {
    data.runs = [
      run("failed-2", "failed"),
      {
        ...run("completed-1", "completed"),
        rubricVersion: 1,
        overallScore: 0,
        evidenceCoverage: 100,
        requiresHumanReview: true,
      },
    ];
    data.detail = {
      ...run("completed-1", "completed"),
      organizationId: "org-1",
      criteria: [],
      structuredOutput: null,
    };
    render(<EthicsAssessmentTab record={record} requestedRun="completed-1" />);
    expect(screen.getByText("Hasil tersimpan completed-1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unduh Laporan Etika AI" })).toBeInTheDocument();
    expect(screen.getByText(/Rubrik: v1 · Skor: 0\/100 · Cakupan bukti: 100%/)).toBeInTheDocument();
  });

  it("menyembunyikan aksi penilaian saat pengguna tidak dapat mengubah use case", () => {
    render(<EthicsAssessmentTab record={{ ...record, canEdit: false }} />);
    expect(screen.getByText("Belum dinilai")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Mulai penilaian" })).not.toBeInTheDocument();
  });

  it("menampilkan hasil saat registrasi direview tanpa menawarkan penilaian baru", () => {
    data.runs = [run("completed-1", "completed")];
    data.detail = {
      ...run("completed-1", "completed"),
      organizationId: "org-1",
      criteria: [],
      structuredOutput: null,
    };
    render(<EthicsAssessmentTab record={{ ...record, registrationStatus: "under_review" }} />);
    expect(screen.getByText("Hasil tersimpan completed-1")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Unduh Laporan Etika AI" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Ulangi Penilaian" })).not.toBeInTheDocument();
  });

  it("hanya memakai proyeksi skor ketika ID run cocok", () => {
    data.runs = [run("completed-1", "completed")];
    data.detail = {
      ...run("completed-1", "completed"),
      organizationId: "org-1",
      criteria: [],
      structuredOutput: null,
    };
    data.projection = {
      ...run("completed-2", "completed"),
      overallScore: null,
      evidenceCoverage: 75,
      scoreClassification: "",
    };
    const view = render(<EthicsAssessmentTab record={record} />);
    expect(screen.getByText("Hasil tersimpan completed-1")).toBeInTheDocument();
    data.projection = { ...data.projection, id: "completed-1" };
    view.rerender(<EthicsAssessmentTab record={record} />);
    expect(
      screen.getByText("Hasil tersimpan completed-1 · Proyeksi completed-1"),
    ).toBeInTheDocument();
  });
});
