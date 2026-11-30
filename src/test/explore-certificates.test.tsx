import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PublicCertificates } from "@/routes/explore";
import type { PublicCertificate } from "@/lib/certificates-api";

const mock = vi.hoisted(() => ({ items: [] as PublicCertificate[] }));

vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { items: mock.items },
  }),
}));

const items: PublicCertificate[] = Array.from({ length: 12 }, (_, index) => ({
  id: `id-${index + 1}`,
  serial: String(index + 1).padStart(10, "0"),
  number: `KOMDIGI/${String(index + 1).padStart(2, "0")}`,
  type: index % 2 === 0 ? "risk" : "ethics",
  useCaseTitle: `Produk ${index + 1}`,
  organizationName: index % 2 === 0 ? "Organisasi A" : "Organisasi B",
  issuedAt: new Date(2026, 10, index + 1).toISOString(),
  expiresAt: new Date(2027, 10, index + 1).toISOString(),
  status: index % 2 === 0 ? "active" : "revoked",
}));

describe("tabel sertifikat publik", () => {
  it("menampilkan 10 baris per halaman dan dapat berpindah halaman", () => {
    mock.items = items;
    render(<PublicCertificates />);
    expect(screen.getByRole("combobox", { name: "Per halaman" })).toHaveValue("10");
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(11);
    fireEvent.click(screen.getByRole("button", { name: "Berikutnya" }));
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(3);
    fireEvent.change(screen.getByRole("combobox", { name: "Per halaman" }), {
      target: { value: "25" },
    });
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(13);
  });

  it("memfilter dan mengurutkan berdasarkan header yang diklik", () => {
    mock.items = items;
    render(<PublicCertificates />);
    fireEvent.change(screen.getByRole("searchbox", { name: "Cari sertifikat" }), {
      target: { value: "Produk" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Organisasi" }), {
      target: { value: "Organisasi B" },
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Jenis sertifikat" }), {
      target: { value: "ethics" },
    });
    expect(within(screen.getByRole("table")).getAllByRole("row")).toHaveLength(7);
    const header = screen.getByRole("columnheader", { name: /Nomor Sertifikat/ });
    fireEvent.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "ascending");
    expect(within(screen.getByRole("table")).getAllByRole("row")[1]).toHaveTextContent("Produk 2");
    fireEvent.click(within(header).getByRole("button"));
    expect(header).toHaveAttribute("aria-sort", "descending");
    expect(within(screen.getByRole("table")).getAllByRole("row")[1]).toHaveTextContent("Produk 12");
  });
});
