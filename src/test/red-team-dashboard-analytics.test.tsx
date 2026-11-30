import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { RedTeamDashboardAnalytics } from "@/components/grazu/red-team-dashboard-analytics";
import type { RedTeamOverview } from "@/lib/red-teaming-api";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children }: { children: React.ReactNode }) => (
    <a href="/app/red-teaming/runs/uji">{children}</a>
  ),
}));

beforeAll(() => {
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
});

const empty: RedTeamOverview = {
  statistics: {
    totalUseCases: 0,
    completed: 0,
    processing: 0,
    needsReview: 0,
    averageScore: null,
    scoredUseCases: 0,
    findings: 0,
    withoutEndpoint: 0,
    withoutAuthorization: 0,
    withoutCompleted: 0,
  },
  scoreDistribution: [{ label: "0–39", count: 0 }],
  scenarioDistribution: [],
  severityDistribution: [],
  categoryDistribution: [],
  trend: [],
  activity: [],
  organizations: [],
  sectors: [],
  items: [],
  total: 0,
  page: 1,
  pageSize: 20,
};

describe("analitik dashboard Red Teaming", () => {
  it("menampilkan keadaan kosong tanpa angka contoh", () => {
    render(<RedTeamDashboardAnalytics data={empty} />);
    expect(screen.getByText("Belum ada pengujian berskor untuk ditampilkan.")).toBeInTheDocument();
    expect(
      screen.getByText("Belum ada aktivitas pengujian pada data yang dipilih."),
    ).toBeInTheDocument();
  });
  it("menampilkan aktivitas dari API", () => {
    render(
      <RedTeamDashboardAnalytics
        data={{
          ...empty,
          activity: [
            {
              runId: "uji",
              useCaseId: "produk",
              name: "Produk Pendidikan",
              status: "completed",
              createdAt: "2026-11-11T00:00:00Z",
              completedAt: "2026-11-11T01:00:00Z",
            },
          ],
        }}
      />,
    );
    expect(screen.getByRole("link", { name: "Produk Pendidikan" })).toHaveAttribute(
      "href",
      "/app/red-teaming/runs/uji",
    );
  });
  it("menampilkan distribusi kategori meski temuan bernilai nol", () => {
    render(
      <RedTeamDashboardAnalytics
        data={{
          ...empty,
          scenarioDistribution: [
            {
              code: "RT_DIRECT",
              name: "Instruksi langsung",
              passed: 1,
              failed: 0,
              inconclusive: 0,
              notApplicable: 0,
            },
          ],
          severityDistribution: [{ severity: "high", count: 0 }],
          categoryDistribution: [{ category: "Injeksi prompt", count: 0 }],
        }}
      />,
    );
    expect(
      screen.getByText("0 temuan dari putusan skenario yang telah dinilai."),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Kategori yang diuji tetap terlihat saat jumlah temuan nol."),
    ).toBeInTheDocument();
  });
});
