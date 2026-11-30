import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { EthicsOverviewDashboard } from "@/components/grazu/ethics-overview-dashboard";
import { ethicsCriteria, type EthicsOverview } from "@/lib/ethics-assessment-api";

const mock = vi.hoisted(() => ({
  query: {} as Record<string, unknown>,
  syncQuery: null as Record<string, unknown> | null,
  isAdmin: false,
  startSync: vi.fn(),
  invalidate: vi.fn(() => Promise.resolve()),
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
  useQuery: ({ queryKey }: { queryKey: string[] }) =>
    queryKey[0] === "ethics-sync"
      ? (mock.syncQuery ?? { isPending: true, isError: false, data: undefined })
      : mock.query,
  useQueryClient: () => ({ invalidateQueries: mock.invalidate }),
  useMutation: ({
    mutationFn,
    onSuccess,
  }: {
    mutationFn: (...args: unknown[]) => unknown;
    onSuccess?: (result: unknown) => void;
  }) => ({
    mutate: (...args: unknown[]) => void Promise.resolve(mutationFn(...args)).then(onSuccess),
    isError: false,
    error: null,
  }),
}));
vi.mock("@/lib/ethics-assessment-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/ethics-assessment-api")>()),
  startEthicsSync: mock.startSync,
}));
vi.mock("@/lib/grazu-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/grazu-api")>()),
  useGrazuSession: () => ({
    isSuccess: true,
    data: {
      user: { id: "user-1" },
      organizations: [{ id: "org-1" }],
      roles: mock.isAdmin ? ["admin"] : [],
      permissions: mock.isAdmin ? ["usecases.update"] : [],
    },
  }),
}));

const title = "Produk AI untuk Layanan Pendidikan dan Administrasi Organisasi dengan Nama Panjang";
const data: EthicsOverview = {
  items: [
    {
      id: "87fb9275-8734-48fb-a0c1-c1226d7f64f3",
      title,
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
        concernsCount: 2,
        needsReviewCount: 1,
        requiresHumanReview: true,
        overallScore: null,
        measuredCriteriaAverage: 68.75,
        measuredCriteriaCount: 2,
        evidenceCoverage: null,
        scoreClassification: "",
      },
    },
    {
      id: "case-2",
      title: "Produk Kedua",
      organizationId: "org-1",
      organizationName: "Organisasi Uji",
      sector: "Pendidikan",
      canEdit: false,
      reportRunId: "",
      latest: null,
    },
  ],
  total: 2,
  page: 1,
  pageSize: 10,
  statistics: {
    totalUseCases: 2,
    completed: 1,
    processing: 0,
    needsReview: 1,
    notAssessed: 1,
    failed: 0,
    concerns: 2,
    criteriaWithFindings: 1,
  },
  criteria: ethicsCriteria.map((criterion, index) => ({
    criterionId: criterion.id,
    name: criterion.name,
    assessedUseCases: 1,
    findingCount: index === 8 ? 2 : 0,
    potentialConcernCount: index === 8 ? 1 : 0,
    insufficientEvidenceCount: 0,
    documentedSafeguardsCount: 1,
    averageScore: index < 2 ? (index === 0 ? 62.5 : 75) : null,
    evidenceCoverage: null,
    eligibleCount: index < 2 ? 1 : 0,
    coverageCount: 0,
  })),
  scoreSummary: {
    averageScore: null,
    averageMeasuredCriteria: 68.75,
    measuredAssessmentCount: 1,
    averageEvidenceCoverage: null,
    eligibleAssessmentCount: 0,
    coverageAssessmentCount: 0,
    incompleteAssessmentCount: 1,
    criteriaNeedingAttention: 1,
  },
  repeatedConcerns: [],
  trend: [],
  comparisons: [],
  organizations: [{ id: "org-1", name: "Organisasi Uji" }],
  sectors: ["Pendidikan"],
};

describe("dashboard penilaian etika", () => {
  beforeEach(() => {
    mock.isAdmin = false;
    mock.syncQuery = null;
    mock.startSync.mockReset();
    mock.invalidate.mockClear();
    vi.stubGlobal(
      "ResizeObserver",
      class {
        observe() {}
        unobserve() {}
        disconnect() {}
      },
    );
  });
  it("menampilkan sembilan skor termasuk nol yang ditandai sementara", () => {
    const scores = [18.75, 43.75, 37.5, 0, 18.75, 31.25, 37.5, 25, 43.75];
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        items: [{ ...data.items[0]!, latest: { ...data.items[0]!.latest!, scoreStatus: "provisional", provisionalOverallScore: 28.47 } }],
        criteria: data.criteria.map((item, index) => ({
          ...item,
          averageScore: index === 8 ? scores[index]! : null,
          eligibleCount: index === 8 ? 1 : 0,
          averageProvisionalScore: index === 8 ? null : scores[index]!,
          provisionalEligibleCount: index === 8 ? 0 : 1,
        })),
        scoreSummary: { ...data.scoreSummary, averageProvisionalScore: 28.47, provisionalAssessmentCount: 1 },
      } satisfies EthicsOverview,
    };
    render(<EthicsOverviewDashboard filters={{ product: data.items[0]!.id }} onChange={vi.fn()} />);
    const header = screen.getByRole("heading", { name: "Penilaian Etika AI" }).closest("header")!;
    expect(within(header).getByText(/Pantau hasil penilaian sembilan nilai etika/)).toBeInTheDocument();
    expect(within(header).getByRole("button", { name: "Sync Data" })).toBeInTheDocument();
    const profile = screen.getByRole("heading", { name: "Profil 9 Nilai Etika AI" }).closest("section")!;
    expect(within(profile).getByText("9 dari 9 nilai memiliki skor")).toBeInTheDocument();
    expect(within(profile).getByText(/Sajikan bukti lebih lanjut agar asesmen lebih komprehensif/)).toBeInTheDocument();
    expect(within(profile).getByText(/0\/100 · Berbasis bukti · 1 penilaian/)).toBeInTheDocument();
    const scoreCards = screen.getByRole("region", { name: "Ringkasan skor etika" });
    expect(within(scoreCards).getByText("Penilaian dengan Skor")).toBeInTheDocument();
    expect(within(scoreCards).getByText("Dari 1 penilaian selesai pada data yang dipilih")).toBeInTheDocument();
    expect(within(scoreCards).queryByText("Use Case dengan Skor Final")).not.toBeInTheDocument();
  });
  it("menampilkan titik awal tren dan mengalihkan grafik ke aktivitas", () => {
    mock.query = {
      isPending: false, isError: false,
      data: { ...data, trend: [{ date: "2026-11-11", completed: 1, findings: 13,
        requiresReview: 1, averageScore: 28.47, scoredCount: 1 }],
        comparisons: [{ ...data.items[0]!, latest: { ...data.items[0]!.latest!,
          scoreStatus: "provisional", provisionalOverallScore: 28.47 } }] } satisfies EthicsOverview,
    };
    render(<EthicsOverviewDashboard filters={{ product: data.items[0]!.id }} onChange={vi.fn()} />);
    expect(screen.getByText("1 penilaian selesai · 1 tanggal penilaian")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Tren skor etika berdasarkan tanggal selesai" })).toBeInTheDocument();
    const metrics = screen.getByRole("table", { name: "Metrik per nilai etika AI" });
    expect(within(metrics).queryByRole("columnheader", { name: "Skor sah" })).not.toBeInTheDocument();
    expect(within(metrics).queryByRole("columnheader", { name: "Dinilai" })).not.toBeInTheDocument();
    const comparison = screen.getByRole("heading", { name: "Perbandingan Penilaian Etika Antar Use Case" }).closest("section")!;
    expect(within(comparison).getByText("28,5 / 100")).toBeInTheDocument();
    expect(within(comparison).queryByText(/Sementara/)).not.toBeInTheDocument();
    expect(screen.getByText(/Ini titik awal/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Aktivitas" }));
    expect(screen.getByRole("img", { name: "Tren aktivitas penilaian etika berdasarkan tanggal selesai" })).toBeInTheDocument();
  });
  it("menampilkan kemajuan nyata dan memperbarui data setelah sinkronisasi", async () => {
    mock.isAdmin = true;
    mock.query = { isPending: false, isError: false, data };
    mock.startSync.mockResolvedValue({ jobId: "sync-1" });
    const processingQuery = {
      isPending: false,
      isError: false,
      data: {
        jobId: "sync-1",
        status: "processing",
        stage: "validating",
        totalRecords: 2,
        completedRecords: 1,
        synchronizedRecords: 1,
        requiresReassessmentRecords: 0,
        failedRecords: 0,
        errorMessage: "",
        lastSynchronizationAt: null,
        details: [],
      },
    };
    const { rerender } = render(
      <EthicsOverviewDashboard filters={{ organizationId: "org-1" }} onChange={vi.fn()} />,
    );
    const button = screen.getByRole("button", { name: "Sync Data" });
    expect(button).toBeEnabled();
    fireEvent.click(button);
    await waitFor(() => expect(mock.startSync).toHaveBeenCalledWith(expect.any(String), "org-1"));
    mock.syncQuery = processingQuery;
    rerender(<EthicsOverviewDashboard filters={{ organizationId: "org-1" }} onChange={vi.fn()} />);
    expect(screen.getByText("Memvalidasi hasil penilaian")).toBeInTheDocument();
    expect(screen.getByText("1 / 2 penilaian diperiksa")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
    mock.syncQuery = {
      ...mock.syncQuery,
      data: {
        ...(mock.syncQuery["data"] as Record<string, unknown>),
        status: "completed",
        stage: "completed",
        completedRecords: 2,
        requiresReassessmentRecords: 1,
      },
    };
    rerender(<EthicsOverviewDashboard filters={{ organizationId: "org-1" }} onChange={vi.fn()} />);
    await waitFor(() => expect(mock.invalidate).toHaveBeenCalled());
    expect(screen.getByText(/1 memerlukan penilaian ulang/)).toBeInTheDocument();
  });

  it("menampilkan status backend per baris, ruang tabel, dan filter tanpa pesan tetap", () => {
    mock.query = { isPending: false, isError: false, data };
    const onChange = vi.fn();
    render(<EthicsOverviewDashboard filters={{}} onChange={onChange} />);
    expect(
      screen.getByRole("img", { name: "Rata-rata kriteria terukur 68,75 dari 100" }),
    ).toBeInTheDocument();
    expect(
      screen.getByText("2 dari 9 kriteria terukur · 1 penilaian; belum menjadi skor keseluruhan"),
    ).toBeInTheDocument();

    const table = screen.getAllByRole("table").at(-1)!;
    const rows = within(table).getAllByRole("row");
    expect(within(rows[1]!).getByText("Selesai")).toBeInTheDocument();
    expect(within(rows[1]!).getByText("Memerlukan tinjauan")).toBeInTheDocument();
    expect(within(rows[2]!).getByText("Belum Dinilai")).toBeInTheDocument();
    expect(
      screen.queryByText("Use case telah terdaftar, tetapi Penilaian Etika AI belum dijalankan."),
    ).not.toBeInTheDocument();
    expect(table.className).toContain("[&_td]:px-3");
    expect(table.className).toContain("sm:[&_td]:px-4");
    expect(screen.getByText(title).closest("td")?.className).toContain("break-words");
    expect(within(table).getByRole("link", { name: title })).toHaveAttribute(
      "href",
      "/app/ethics/87fb9275-8734-48fb-a0c1-c1226d7f64f3",
    );
    const metrics = screen.getByRole("table", { name: "Metrik per nilai etika AI" });
    expect(within(metrics).getAllByRole("row")[1]).toHaveTextContent("Kekayaan Intelektual");
    fireEvent.click(screen.getByRole("button", { name: "Skor tertinggi" }));
    expect(within(metrics).getAllByRole("row")[1]).toHaveTextContent("Kemanusiaan");
    expect(screen.getByText(/Skor belum tersedia:/)).toBeInTheDocument();

    fireEvent.change(screen.getByRole("textbox", { name: "Cari nama produk AI" }), {
      target: { value: "Pendidikan" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cari" }));
    expect(onChange).toHaveBeenCalledWith({ search: "Pendidikan", page: 1 });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter status penilaian" }), {
      target: { value: "completed" },
    });
    expect(onChange).toHaveBeenCalledWith({ status: "completed", page: 1 });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter organisasi" }), {
      target: { value: "org-1" },
    });
    expect(onChange).toHaveBeenCalledWith({ organizationId: "org-1", page: 1 });
    fireEvent.change(screen.getByRole("combobox", { name: "Filter sektor" }), {
      target: { value: "Pendidikan" },
    });
    expect(onChange).toHaveBeenCalledWith({ sector: "Pendidikan", page: 1 });
  });

  it("menampilkan pesan kosong hanya saat seluruh use case terfilter belum dinilai", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        items: [data.items[1]],
        total: 1,
        statistics: {
          ...data.statistics,
          totalUseCases: 1,
          completed: 0,
          notAssessed: 1,
          concerns: 0,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{ search: "Kedua" }} onChange={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent(
      "Belum ada hasil penilaian etika untuk use case yang cocok dengan filter.",
    );
    expect(
      screen.getByText("Belum ada hasil penilaian selesai pada data yang dipilih."),
    ).toBeInTheDocument();
    expect(screen.getByText("Belum ada hasil selesai untuk dibandingkan.")).toBeInTheDocument();
  });

  it("membedakan skor nol yang sah dari skor yang belum tersedia", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        scoreSummary: {
          ...data.scoreSummary,
          averageScore: 0,
          eligibleAssessmentCount: 1,
          incompleteAssessmentCount: 0,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(
      screen.getByRole("img", { name: "Rata-rata skor etika final 0 dari 100" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("Skor keseluruhan belum tersedia")).not.toBeInTheDocument();
    expect(
      screen.getByText(
        "Profil numerik belum dapat dibentuk; nilai yang tersedia ditampilkan sebagai titik.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: /^Profil 9 Nilai Etika AI/ }).querySelectorAll("polygon"),
    ).toHaveLength(10);
  });

  it("menjelaskan skor kosong dengan alasan dari API tanpa mengganti null menjadi nol", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        items: [
          {
            ...data.items[0]!,
            latest: {
              ...data.items[0]!.latest!,
              missingEvidenceReasons: ["Cakupan bukti belum memenuhi ambang rubrik."],
            },
          },
        ],
        scoreSummary: {
          ...data.scoreSummary,
          averageMeasuredCriteria: null,
          measuredAssessmentCount: 0,
          averageEvidenceCoverage: 45.8,
          coverageAssessmentCount: 1,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(
      screen.getByRole("img", { name: "Skor keseluruhan belum tersedia" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Cakupan bukti rata-rata: 45,8%/)).toBeInTheDocument();
    expect(screen.getByText(/Cakupan bukti belum memenuhi ambang rubrik/)).toBeInTheDocument();
  });

  it("menampilkan skor dari API dan mengubah peringkat grafik tanpa mengisi skor kosong", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        criteria: data.criteria.map((item, index) => ({
          ...item,
          averageScore: index === 0 ? 72 : index === 1 ? 91 : index === 2 ? 0 : null,
          eligibleCount: index < 3 ? 1 : 0,
        })),
        scoreSummary: {
          ...data.scoreSummary,
          averageScore: 54.3,
          eligibleAssessmentCount: 1,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(
      screen.getByRole("img", { name: "Rata-rata skor etika final 54,3 dari 100" }),
    ).toBeInTheDocument();
    const radar = screen.getByRole("img", { name: /^Profil 9 Nilai Etika AI/ });
    expect(radar.querySelectorAll("polygon")).toHaveLength(10);
    expect(radar.querySelectorAll("circle")).toHaveLength(10);

    const metrics = screen.getByRole("table", { name: "Metrik per nilai etika AI" });
    fireEvent.click(screen.getByRole("button", { name: "Skor tertinggi" }));
    expect(within(metrics).getAllByRole("row")[1]).toHaveTextContent("Kemanusiaan");
    expect(screen.getByRole("img", { name: /Diagram batang skor tertinggi/ })).toBeInTheDocument();
    expect(screen.getByText(/Skor belum tersedia:/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Skor terendah" }));
    expect(within(metrics).getAllByRole("row")[1]).toHaveTextContent("Keamanan");
    expect(screen.getByRole("img", { name: /Diagram batang skor terendah/ })).toBeInTheDocument();
  });

  it("menampilkan rata-rata sementara terpisah dan mempertahankan radar parsial", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        criteria: data.criteria.map((item, index) => ({
          ...item,
          averageScore: null,
          eligibleCount: 0,
          averageProvisionalScore: index === 0 ? 62.5 : null,
          provisionalEligibleCount: index === 0 ? 1 : 0,
        })),
        scoreSummary: {
          ...data.scoreSummary,
          averageProvisionalScore: 62.5,
          provisionalAssessmentCount: 1,
          averageEvidenceCoverage: 60,
          coverageAssessmentCount: 1,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(
      screen.getByRole("img", { name: "Rata-rata skor etika berdasarkan bukti yang tersedia 62,5 dari 100" }),
    ).toBeInTheDocument();
    expect(screen.getByText("62,5/100")).toBeInTheDocument();
    const radar = screen.getByRole("img", { name: /^Profil 9 Nilai Etika AI/ });
    expect(radar.querySelectorAll("polygon")).toHaveLength(10);
    expect(radar.querySelectorAll("circle")).toHaveLength(10);
    expect(radar.querySelectorAll("line[stroke='var(--chart-2)']")).toHaveLength(0);
    expect(screen.getByText("62,5/100 · Berbasis bukti · 1 penilaian")).toBeInTheDocument();
  });

  it("membentuk poligon radar hanya ketika sembilan nilai memiliki skor", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        criteria: data.criteria.map((item, index) => ({
          ...item,
          averageScore: index * 10,
          eligibleCount: 1,
        })),
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    const radar = screen.getByRole("img", { name: /^Profil 9 Nilai Etika AI/ });
    expect(radar.querySelectorAll("polygon")).toHaveLength(11);
    expect(screen.getByText("9 dari 9 nilai memiliki skor")).toBeInTheDocument();
  });

  it("menampilkan kegagalan tanpa memasukkan skor yang tidak sah", () => {
    mock.query = {
      isPending: false,
      isError: false,
      data: {
        ...data,
        items: [
          {
            ...data.items[0]!,
            latest: {
              ...data.items[0]!.latest!,
              status: "failed",
              errorCode: "LLM_INVALID_JSON",
            },
          },
        ],
        scoreSummary: {
          ...data.scoreSummary,
          averageMeasuredCriteria: null,
          measuredAssessmentCount: 0,
        },
      },
    };
    render(<EthicsOverviewDashboard filters={{}} onChange={vi.fn()} />);
    expect(screen.getByText("Jawaban model bukan JSON yang valid.")).toBeInTheDocument();
    expect(
      screen.getByRole("img", { name: "Skor keseluruhan belum tersedia" }),
    ).toBeInTheDocument();
  });
});
