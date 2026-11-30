import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RiskOverviewDashboard } from "@/components/grazu/risk-overview-dashboard";
import type { RiskDashboardData } from "@/lib/risk-assessment-api";

const mock = vi.hoisted(() => ({
  query: {} as Record<string, unknown>,
  getRiskDashboard: vi.fn(),
}));

vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    params,
  }: {
    children: React.ReactNode;
    to: string;
    params?: { id: string };
  }) => <a href={params ? to.replace("$id", params.id) : to}>{children}</a>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => mock.query,
  useQueryClient: () => ({ invalidateQueries: vi.fn() }),
  useMutation: () => ({ mutate: vi.fn(), isError: false, error: null }),
}));
vi.mock("@/lib/grazu-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/grazu-api")>()),
  useGrazuSession: () => ({
    isSuccess: true,
    data: {
      user: { id: "user-1" },
      organizations: [{ id: "org-1" }],
      roles: [],
      permissions: ["usecases.read"],
    },
  }),
}));
vi.mock("@/lib/risk-assessment-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/risk-assessment-api")>()),
  getRiskDashboard: mock.getRiskDashboard,
}));

const data: RiskDashboardData = {
  items: [
    {
      id: "56dcf95e-8842-4c11-ab67-6c055388a0ba",
      title: "Produk Pendidikan",
      organizationId: "org-1",
      organizationName: "Organisasi Uji",
      sector: "Pendidikan",
      canEdit: false,
      reportRunId: "run-1",
      latest: {
        id: "run-1",
        status: "completed",
        stage: "completed",
        progressPercent: 100,
        errorCode: "",
        errorMessage: "",
        createdAt: "2026-11-08T12:00:00Z",
        completedAt: "2026-11-08T12:05:00Z",
        riskLevel: null,
        requiresHumanReview: true,
        findingsCount: 1,
        needsReviewCount: 1,
      },
    },
  ],
  total: 1,
  page: 1,
  pageSize: 10,
  statistics: {
    totalUseCases: 1,
    completed: 1,
    highRisk: null,
    needsReview: 1,
    notAssessed: 0,
    pending: 0,
    processing: 0,
    failed: 0,
    findings: 1,
  },
  distribution: { low: 0, medium: 0, high: 0, critical: 0, unknown: 1, classified: 0 },
  recentActivity: [],
  organizations: [{ id: "org-1", name: "Organisasi Uji" }],
  sectors: ["Pendidikan"],
};

describe("dashboard penilaian risiko", () => {
  it("menampilkan angka tersimpan tanpa mengarang klasifikasi dan mencari saat dikirim", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        statistics: { ...data.statistics, completed: 2 },
        distribution: { ...data.distribution, unknown: 2 },
      },
    };
    const onChange = vi.fn();
    render(<RiskOverviewDashboard filters={{}} onChange={onChange} />);
    expect(screen.getByText("Produk Pendidikan")).toBeInTheDocument();
    expect(
      screen.getByText(
        "Hasil lama hanya mencatat indikasi per kriteria. Jalankan penilaian ulang untuk mendapatkan skor kemungkinan × dampak dan klasifikasi awal.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByText("Klasifikasi belum tersedia")).toBeInTheDocument();
    expect(screen.getByTitle("Belum Dapat Ditentukan: 2")).toHaveStyle({ width: "100%" });
    expect(screen.getByRole("img", { name: /Belum Dapat Ditentukan 2/ })).toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Jumlah penilaian menurut tingkat risiko" }),
    ).toHaveTextContent("Belum Dapat Ditentukan2");
    expect(screen.getByRole("table").className).toContain("[&_td]:px-3");
    expect(screen.getByRole("table").className).toContain("sm:[&_td]:px-4");
    expect(screen.getByText("Produk Pendidikan").closest("td")?.className).toContain("break-words");
    expect(screen.getByRole("link", { name: "Produk Pendidikan" })).toHaveAttribute(
      "href",
      "/app/risk/56dcf95e-8842-4c11-ab67-6c055388a0ba",
    );
    const search = screen.getByRole("textbox", { name: "Cari nama produk AI" });
    fireEvent.change(search, { target: { value: "Produk" } });
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Cari" }));
    expect(onChange).toHaveBeenCalledWith({ search: "Produk", page: 1 });
  });

  it("membagi segmen menurut jumlah backend dan tidak membuat bar saat belum ada hasil", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        statistics: { ...data.statistics, completed: 4 },
        distribution: {
          low: 1,
          medium: 1,
          high: 0,
          critical: 0,
          unknown: 2,
          classified: 2,
        },
      },
    };
    const view = render(<RiskOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(screen.getByTitle("Risiko Rendah: 1")).toHaveStyle({ width: "25%" });
    expect(screen.getByTitle("Risiko Sedang: 1")).toHaveStyle({ width: "25%" });
    expect(screen.getByTitle("Belum Dapat Ditentukan: 2")).toHaveStyle({ width: "50%" });
    expect(screen.queryByTitle("Risiko Tinggi: 0")).not.toBeInTheDocument();
    expect(
      screen.getByRole("list", { name: "Jumlah penilaian menurut tingkat risiko" }),
    ).toHaveTextContent("Risiko Tinggi0");

    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        statistics: { ...data.statistics, completed: 0 },
        distribution: { low: 0, medium: 0, high: 0, critical: 0, unknown: 0, classified: 0 },
      },
    };
    view.rerender(<RiskOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(screen.getByText("Belum ada hasil selesai untuk ditampilkan.")).toBeInTheDocument();
    expect(
      screen.queryByRole("img", { name: /Distribusi tingkat risiko/ }),
    ).not.toBeInTheDocument();
  });

  it("membedakan kegagalan API dari daftar yang kosong", () => {
    mock.query = {
      isPending: false,
      isError: true,
      error: new Error("gagal"),
      refetch: vi.fn(),
    };
    render(<RiskOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Data dashboard penilaian risiko belum dapat dimuat.",
    );
    expect(screen.getByRole("button", { name: "Coba Lagi" })).toBeInTheDocument();
  });
});
