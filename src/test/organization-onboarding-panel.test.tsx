import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationOnboardingPanel } from "@/components/grazu/organization-onboarding-panel";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = vi.fn();

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
  search: vi.fn(),
  create: vi.fn(),
  join: vi.fn(),
  options: vi.fn(),
  regions: vi.fn(),
  addOption: vi.fn(),
}));
vi.mock("@/lib/organization-form-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/organization-form-api")>()),
  organizationOptions: mocks.options,
  organizationRegionChildren: mocks.regions,
  addOrganizationOption: mocks.addOption,
}));
vi.mock("@/lib/organization-api", () => ({
  useOrganizationSummary: mocks.summary,
  searchOrganizations: mocks.search,
  createOrganization: mocks.create,
  requestOrganizationMembership: mocks.join,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function renderPanel(mode: "create" | "search") {
  mocks.options.mockImplementation(async (kind: string) => ({
    items: kind === "type" ? [{ id: "type-1", kind, name: "Kementerian" }] : [],
  }));
  mocks.regions.mockImplementation(async (level: string) => ({
    items:
      level === "districts"
        ? [{ code: "31.74.06", name: "Cilandak" }]
        : [{ code: "31.74.06.1001", name: "Cilandak Barat" }],
  }));
  mocks.summary.mockReturnValue({
    isPending: false,
    isError: false,
    isSuccess: true,
    data: { hasActiveMembership: false, pendingJoinRequests: [], memberships: [] },
  });
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OrganizationOnboardingPanel mode={mode} />
    </QueryClientProvider>,
  );
}
describe("organization onboarding actions", () => {
  it("offers a create path when the real organization search returns no records", async () => {
    mocks.search.mockResolvedValue({ items: [], total: 0 });
    renderPanel("search");
    expect(
      await screen.findByRole("heading", { name: "Belum ada organisasi untuk ditampilkan" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buat Organisasi Baru" })).toBeInTheDocument();
  });
  it("adds a database option and keeps entered organization details", async () => {
    mocks.addOption.mockResolvedValue({ id: "type-new", kind: "type", name: "Lembaga Baru" });
    renderPanel("create");
    fireEvent.change(screen.getByLabelText(/Nama Organisasi/), {
      target: { value: "Organisasi Tetap" },
    });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Jenis Organisasi/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Jenis Organisasi/ }));
    fireEvent.click(screen.getByRole("button", { name: /Lainya/ }));
    fireEvent.change(screen.getByLabelText(/Nama jenis organisasi/), {
      target: { value: "Lembaga Baru" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Simpan" }));
    await waitFor(() => expect(mocks.addOption).toHaveBeenCalledWith("type", "Lembaga Baru"));
    expect(screen.getByLabelText(/Nama Organisasi/)).toHaveValue("Organisasi Tetap");
    expect(screen.getByRole("combobox", { name: /Jenis Organisasi/ })).toHaveTextContent(
      "Lembaga Baru",
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Provinsi/ }));
    fireEvent.click(screen.getByText("DKI Jakarta"));
    fireEvent.click(screen.getByRole("combobox", { name: /Kabupaten\/Kota/ }));
    fireEvent.click(screen.getByText("Kota Administrasi Jakarta Selatan"));
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Kecamatan/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Kecamatan/ }));
    fireEvent.click(screen.getByText("Cilandak"));
    fireEvent.click(screen.getByRole("combobox", { name: /Provinsi/ }));
    fireEvent.click(screen.getByText("Jawa Barat"));
    expect(screen.getByRole("combobox", { name: /Kabupaten\/Kota/ })).toHaveTextContent(
      "Pilih kabupaten/kota",
    );
    expect(screen.getByRole("combobox", { name: /Kecamatan/ })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: /Kelurahan\/Desa/ })).toBeDisabled();
  });
  it("submits organization creation and displays its active administrator membership", async () => {
    mocks.create.mockResolvedValue({
      organization: { id: "o1", name: "Kementerian ABC" },
      membership: { membershipRole: "organization_admin", status: "active" },
    });
    renderPanel("create");
    fireEvent.change(screen.getByLabelText(/Nama Organisasi/), {
      target: { value: "Kementerian ABC" },
    });
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Jenis Organisasi/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Jenis Organisasi/ }));
    fireEvent.click(await screen.findByText("Kementerian"));
    fireEvent.click(screen.getByRole("combobox", { name: /Provinsi/ }));
    fireEvent.click(screen.getByText("DKI Jakarta"));
    fireEvent.click(screen.getByRole("combobox", { name: /Kabupaten\/Kota/ }));
    fireEvent.click(screen.getByText("Kota Administrasi Jakarta Selatan"));
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Kecamatan/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Kecamatan/ }));
    fireEvent.click(await screen.findByText("Cilandak"));
    await waitFor(() =>
      expect(screen.getByRole("combobox", { name: /Kelurahan\/Desa/ })).not.toBeDisabled(),
    );
    fireEvent.click(screen.getByRole("combobox", { name: /Kelurahan\/Desa/ }));
    fireEvent.click(await screen.findByText("Cilandak Barat"));
    fireEvent.click(screen.getByRole("button", { name: "Buat Organisasi" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Kementerian ABC",
          type: "Kementerian",
          villageCode: "31.74.06.1001",
        }),
      ),
    );
    expect(
      await screen.findByText(/Keanggotaan Anda: administrator organisasi aktif/),
    ).toBeInTheDocument();
  });
  it("submits a join request for a real search result", async () => {
    mocks.search.mockResolvedValue({
      items: [{ id: "o1", name: "Kementerian ABC", type: "Kementerian" }],
      total: 1,
    });
    mocks.join.mockResolvedValue({ id: "r1", status: "pending" });
    renderPanel("search");
    await screen.findByText("Kementerian ABC");
    fireEvent.change(screen.getByLabelText(/Nama organisasi/), { target: { value: "ABC" } });
    fireEvent.click(screen.getByRole("button", { name: "Cari" }));
    await waitFor(() =>
      expect(mocks.search).toHaveBeenCalledWith("ABC", expect.any(AbortSignal), 0),
    );
    fireEvent.click(await screen.findByRole("button", { name: "Ajukan Keanggotaan" }));
    await waitFor(() => expect(mocks.join).toHaveBeenCalledWith("o1", ""));
    expect(await screen.findByText(/menunggu persetujuan/)).toBeInTheDocument();
  });
});
