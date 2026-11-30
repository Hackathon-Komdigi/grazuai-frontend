import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RealOrganizations } from "@/components/grazu/real-organizations";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = vi.fn();

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  list: vi.fn(),
  users: vi.fn(),
  create: vi.fn(),
  patch: vi.fn(),
  assign: vi.fn(),
  members: vi.fn(),
  requests: vi.fn(),
  reviews: vi.fn(),
  products: vi.fn(),
  reviewRequest: vi.fn(),
  options: vi.fn(),
  regions: vi.fn(),
}));
vi.mock("@/lib/organization-form-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/organization-form-api")>()),
  organizationOptions: mocks.options,
  organizationRegionChildren: mocks.regions,
}));
vi.mock("@/lib/grazu-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/grazu-api")>()),
  useGrazuSession: mocks.session,
}));
vi.mock("@/lib/admin-organizations-api", () => ({
  listAdminOrganizations: mocks.list,
  searchEligibleOrganizationAdmins: mocks.users,
  createAdminOrganization: mocks.create,
  patchAdminOrganization: mocks.patch,
  assignInitialAdmin: mocks.assign,
  adminOrganizationMembers: mocks.members,
  adminOrganizationRequests: mocks.requests,
  adminOrganizationReviews: mocks.reviews,
  adminOrganizationUseCases: mocks.products,
}));
vi.mock("@/lib/organization-api", () => ({ reviewOrganizationJoinRequest: mocks.reviewRequest }));
const org = {
  id: "org-1",
  name: "Kementerian ABC",
  type: "Kementerian",
  status: "active",
  verificationStatus: "pending",
  sector: "Pemerintahan",
  province: "Jakarta",
  city: "Jakarta Pusat",
  address: "Jl. Contoh 1",
  contactEmail: "kontak@example.test",
  contactPhone: "021123456",
  website: null,
  provinceCode: null,
  cityCode: null,
  nationalScope: false,
  createdAt: "2026-11-03T00:00:00Z",
  updatedAt: "2026-11-03T00:00:00Z",
  memberCount: 1,
  adminCount: 1,
  pendingJoinRequestCount: 1,
  productCount: 0,
};
function defaults() {
  mocks.options.mockImplementation(async (kind: string) => ({
    items: kind === "type" ? [{ id: "type-1", kind, name: "Instansi" }] : [],
  }));
  mocks.regions.mockImplementation(async (level: string) => ({
    items:
      level === "districts"
        ? [{ code: "31.74.06", name: "Cilandak" }]
        : [{ code: "31.74.06.1001", name: "Cilandak Barat" }],
  }));
  mocks.session.mockReturnValue({
    authState: "authenticated",
    data: {
      user: { id: "u-admin" },
      roles: ["admin"],
      permissions: ["organizations.manage", "users.manage"],
    },
  });
  mocks.list.mockResolvedValue({
    items: [org],
    total: 1,
    limit: 20,
    offset: 0,
    stats: {
      pending: 1,
      verified: 0,
      needs_revision: 0,
      rejected: 0,
      unrecorded: 0,
      pendingJoinRequests: 1,
    },
  });
  mocks.users.mockResolvedValue({
    items: [
      {
        id: "u-1",
        displayName: "Jane Doe",
        email: "jane@example.test",
        status: "active",
        roles: ["client"],
      },
      {
        id: "u-2",
        displayName: "John Doe",
        email: "john@example.test",
        status: "active",
        roles: ["admin"],
      },
    ],
    total: 1,
  });
  mocks.create.mockResolvedValue({
    organization: { id: "org-2" },
    membership: { membershipRole: "organization_admin", status: "active" },
  });
  mocks.members.mockResolvedValue({
    items: [
      {
        userId: "u-1",
        displayName: "Jane Doe",
        membershipRole: "organization_admin",
        status: "active",
      },
    ],
  });
  mocks.requests.mockResolvedValue({
    items: [
      {
        id: "r-1",
        requesterUserId: "u-2",
        requesterName: "Pemohon",
        message: "Mohon bergabung",
        status: "pending",
      },
    ],
  });
  mocks.reviews.mockResolvedValue({ items: [] });
  mocks.products.mockResolvedValue({ items: [] });
}
function mount() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <RealOrganizations />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("platform organization administration", () => {
  it("shows a genuine empty list with zero statistics after a successful response", async () => {
    defaults();
    mocks.list.mockResolvedValue({
      items: [],
      total: 0,
      limit: 20,
      offset: 0,
      stats: {
        pending: 0,
        verified: 0,
        needs_revision: 0,
        rejected: 0,
        unrecorded: 0,
        pendingJoinRequests: 0,
      },
    });
    mount();
    expect(await screen.findByText("Tidak ada organisasi yang cocok.")).toBeInTheDocument();
    expect(screen.getAllByText("0").length).toBeGreaterThan(0);
  });
  it("shows a retry when the account check fails", () => {
    defaults();
    const refetch = vi.fn();
    mocks.session.mockReturnValue({
      authState: "error",
      error: new Error("Koneksi terputus"),
      refetch,
    });
    mount();
    expect(screen.getByRole("alert")).toHaveTextContent("Koneksi terputus");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(refetch).toHaveBeenCalled();
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("requires a platform admin role even when a permission is present", () => {
    defaults();
    mocks.session.mockReturnValue({
      authState: "authenticated",
      data: { user: { id: "u-member" }, roles: ["client"], permissions: ["organizations.manage"] },
    });
    mount();
    expect(screen.getByRole("alert")).toHaveTextContent("Akses ditolak");
    expect(mocks.list).not.toHaveBeenCalled();
  });
  it("searches eligible users and creates an organization with the selected admin", async () => {
    defaults();
    mount();
    await screen.findByText("Kementerian ABC");
    fireEvent.click(screen.getByRole("button", { name: "Tambah Organisasi" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).getByLabelText(/Admin Organisasi/)).toBeInTheDocument();
    fireEvent.focus(within(dialog).getByLabelText(/Admin Organisasi/));
    fireEvent.click(await within(dialog).findByRole("option", { name: /Jane Doe/ }));
    fireEvent.focus(within(dialog).getByLabelText(/Admin Organisasi/));
    fireEvent.click(await within(dialog).findByRole("option", { name: /John Doe/ }));
    fireEvent.change(within(dialog).getByLabelText(/Nama Organisasi/), {
      target: { value: "Organisasi Baru" },
    });
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Jenis Organisasi/ })).not.toBeDisabled(),
    );
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Jenis Organisasi/ }));
    fireEvent.click(await screen.findByText("Instansi"));
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Provinsi/ }));
    fireEvent.click(screen.getByText("DKI Jakarta"));
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Kabupaten\/Kota/ }));
    fireEvent.click(screen.getByText("Kota Administrasi Jakarta Selatan"));
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Kecamatan/ })).not.toBeDisabled(),
    );
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Kecamatan/ }));
    fireEvent.click(await screen.findByText("Cilandak"));
    await waitFor(() =>
      expect(within(dialog).getByRole("combobox", { name: /Kelurahan\/Desa/ })).not.toBeDisabled(),
    );
    fireEvent.click(within(dialog).getByRole("combobox", { name: /Kelurahan\/Desa/ }));
    fireEvent.click(await screen.findByText("Cilandak Barat"));
    fireEvent.click(within(dialog).getByRole("button", { name: "Tambah Organisasi" }));
    await waitFor(() =>
      expect(mocks.create).toHaveBeenCalledWith(
        expect.objectContaining({
          name: "Organisasi Baru",
          type: "Instansi",
          initialAdminUserIds: ["u-1", "u-2"],
          villageCode: "31.74.06.1001",
        }),
      ),
    );
  });
  it("shows real detail counts and pending membership requests", async () => {
    defaults();
    mount();
    await screen.findByText("Kementerian ABC");
    fireEvent.click(screen.getByRole("button", { name: "Detail" }));
    expect(await screen.findByText("Pemohon")).toBeInTheDocument();
    expect(mocks.members).toHaveBeenCalledWith("org-1", expect.any(AbortSignal));
    expect(mocks.requests).toHaveBeenCalledWith("org-1", expect.any(AbortSignal));
    expect(screen.getByText(/Admin Organisasi \(1\)/)).toBeInTheDocument();
  });
  it("edits an older record without clearing its incomplete region", async () => {
    defaults();
    mocks.patch.mockResolvedValue({ id: "org-1" });
    mount();
    await screen.findByText("Kementerian ABC");
    fireEvent.click(screen.getByRole("button", { name: "Edit Organisasi Kementerian ABC" }));
    const dialog = screen.getByRole("dialog");
    fireEvent.change(within(dialog).getByLabelText("Alamat Organisasi"), {
      target: { value: "Jl. Baru\nLantai 2" },
    });
    fireEvent.click(within(dialog).getByRole("button", { name: "Simpan Perubahan" }));
    await waitFor(() => expect(mocks.patch).toHaveBeenCalled());
    const patch = mocks.patch.mock.calls[0]?.[1];
    expect(patch.address).toBe("Jl. Baru\nLantai 2");
    expect(patch).not.toHaveProperty("provinceCode");
    expect(patch).not.toHaveProperty("cityCode");
    expect(patch).not.toHaveProperty("districtCode");
    expect(patch).not.toHaveProperty("villageCode");
  });
});
