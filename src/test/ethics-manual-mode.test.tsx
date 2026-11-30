import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ethicsPrinciples } from "@/lib/assessments";
import { type RegisteredUseCase } from "@/lib/use-cases-api";

const mock = vi.hoisted(() => ({
  search: { product: "case-1", mode: "manual" } as {
    product?: string;
    mode?: "manual";
  },
}));

vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({
    options,
    useSearch: () => mock.search,
  }),
  useNavigate: () => vi.fn(),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { items: [record] },
  }),
}));
vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({ isSuccess: true, data: { user: { id: "user-1" } } }),
}));
vi.mock("@/components/grazu/ethics-overview-dashboard", () => ({
  EthicsOverviewDashboard: () => <p>Dashboard penilaian AI</p>,
}));
vi.mock("@/components/grazu/product-selector", () => ({
  ProductSelector: () => null,
}));
vi.mock("@/components/grazu/regulatory-support", () => ({
  RegulatorySupport: () => null,
}));
vi.mock("@/components/grazu/ethics-assessment-tab", () => ({
  EthicsAssessmentTab: () => <p>Hasil Penilaian AI</p>,
}));

const record = {
  id: "case-1",
  organizationId: "org-1",
  organizationName: "Organisasi Uji",
  title: "Produk Uji",
  data: {},
  registrationStatus: "registered",
  createdAt: "2026-11-08T12:00:00Z",
  updatedAt: "2026-11-08T12:00:00Z",
} as RegisteredUseCase;

import { Route } from "@/routes/app.ethics.index";

describe("mode Asesmen Manual", () => {
  it("menampilkan dashboard AI langsung tanpa tab", () => {
    mock.search = {};
    const Page = Route.options.component!;
    render(<Page />);
    expect(screen.getByText("Dashboard penilaian AI")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
  });

  it("mempertahankan akses manual melalui URL lama dan menjaga isi asesmen", () => {
    mock.search = { product: "case-1", mode: "manual" };
    const Page = Route.options.component!;
    render(<Page />);
    expect(screen.queryByRole("tab")).not.toBeInTheDocument();
    for (const principle of ethicsPrinciples) {
      expect(screen.getByText(principle.name)).toBeInTheDocument();
    }
    fireEvent.click(screen.getByText(ethicsPrinciples[0]!.name));
    const question = ethicsPrinciples[0]!.questions[0]!;
    fireEvent.click(
      screen.getByRole("radiogroup", { name: question }).querySelector('[role="radio"]')!,
    );
    const note = screen.getByLabelText(`Catatan bukti (opsional)`) as HTMLTextAreaElement;
    fireEvent.change(note, { target: { value: "Dokumen internal diperiksa." } });
    fireEvent.click(screen.getByRole("button", { name: "Simpan Draft" }));
    expect(screen.getByText(/Draft untuk Produk Uji disimpan di sesi ini/)).toBeInTheDocument();
    expect(
      screen.getByRole("radiogroup", { name: question }).querySelector('[aria-checked="true"]'),
    ).not.toBeNull();
    expect(note.value).toBe("Dokumen internal diperiksa.");
    expect(screen.getByText(/Draft untuk Produk Uji disimpan di sesi ini/)).toBeInTheDocument();
  });
});
