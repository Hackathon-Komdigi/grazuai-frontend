import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ComponentProps, ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationWorkspace } from "@/components/grazu/organization-workspace";

const mocks = vi.hoisted(() => ({
  summary: vi.fn(),
  members: vi.fn(),
  adminRequests: vi.fn(),
  review: vi.fn(),
  myRequests: vi.fn(),
  profile: vi.fn(),
  invitations: vi.fn(),
  myInvitations: vi.fn(),
}));
vi.mock("@/lib/organization-api", () => ({
  useOrganizationSummary: mocks.summary,
  organizationMembers: mocks.members,
  organizationJoinRequests: mocks.adminRequests,
  reviewOrganizationJoinRequest: mocks.review,
  myJoinRequests: mocks.myRequests,
  organizationProfile: mocks.profile,
  organizationInvitations: mocks.invitations,
  myOrganizationInvitations: mocks.myInvitations,
}));
vi.mock("@tanstack/react-router", () => ({
  Link: ({
    children,
    to,
    search: _search,
    ...props
  }: { children: ReactNode; to: string; search?: unknown } & ComponentProps<"a">) => (
    <a href={to} {...props}>
      {children}
    </a>
  ),
}));
vi.mock("@/components/grazu/organization-onboarding-panel", () => ({
  OrganizationOnboardingPanel: () => <div>Form organisasi</div>,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount(mode: "manage" | "requests" | "overview" | "invitations", organizationId?: string) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <OrganizationWorkspace mode={mode} {...(organizationId ? { organizationId } : {})} />
    </QueryClientProvider>,
  );
}
const admin = {
  organizationId: "org-a",
  name: "Organisasi A",
  membershipRole: "organization_admin",
  status: "active",
};
const member = {
  organizationId: "org-b",
  name: "Organisasi B",
  membershipRole: "organization_member",
  status: "active",
};

describe("organization workspace", () => {
  it("shows onboarding state only after an empty summary succeeds", () => {
    mocks.summary.mockReturnValue({
      authState: "authenticated",
      isPending: false,
      isError: false,
      data: { memberships: [], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mount("overview");
    expect(
      screen.getByRole("heading", { name: "Mulai dengan organisasi Anda" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Buat Organisasi Baru" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Gabung ke Organisasi" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Mulai Buat Organisasi/ })).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: /Cari Organisasi/ }).length).toBeGreaterThan(1);
    expect(screen.getByText("Belum ada keanggotaan aktif")).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Organisasi dan Onboarding" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Permintaan Bergabung" })).not.toBeInTheDocument();
    expect(screen.queryByText("Data organisasi belum dapat dimuat.")).not.toBeInTheDocument();
  });
  it("shows an account error with a retry instead of indefinite loading", () => {
    const refetchAuth = vi.fn();
    mocks.summary.mockReturnValue({
      authState: "error",
      authError: new Error("Koneksi terputus"),
      refetchAuth,
      isPending: true,
    });
    mount("requests");
    expect(screen.getByRole("alert")).toHaveTextContent("Koneksi terputus");
    fireEvent.click(screen.getByRole("button", { name: "Coba lagi" }));
    expect(refetchAuth).toHaveBeenCalled();
  });
  it("loads and reviews requests only for an active admin organization", async () => {
    mocks.invitations.mockResolvedValue({ items: [] });
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [admin, member] },
    });
    mocks.members.mockResolvedValue({
      items: [
        {
          userId: "u1",
          displayName: "Admin A",
          membershipRole: "organization_admin",
          status: "active",
        },
      ],
    });
    mocks.adminRequests.mockResolvedValue({
      items: [
        {
          id: "r1",
          requesterUserId: "u2",
          requesterName: "Pemohon",
          message: "Mohon bergabung",
          status: "pending",
        },
      ],
    });
    mocks.review.mockResolvedValue({ id: "r1", status: "approved" });
    mount("manage");
    expect(screen.getByRole("link", { name: "Permintaan Bergabung" })).toBeInTheDocument();
    await screen.findByText("Pemohon");
    expect(mocks.members).toHaveBeenCalledWith("org-a", expect.any(AbortSignal));
    expect(mocks.adminRequests).toHaveBeenCalledWith("org-a", expect.any(AbortSignal));
    expect(mocks.adminRequests).not.toHaveBeenCalledWith("org-b", expect.anything());
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() => expect(mocks.review).toHaveBeenCalledWith("org-a", "r1", "approve"));
  });
  it("shows request history statuses from the backend", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [member] },
    });
    mocks.myRequests.mockResolvedValue({
      items: [
        {
          id: "r1",
          organizationId: "org-a",
          organizationName: "Organisasi A",
          status: "approved",
          message: "",
          createdAt: "2026-11-03T00:00:00Z",
        },
        {
          id: "r2",
          organizationId: "org-b",
          organizationName: "Organisasi B",
          status: "rejected",
          message: "",
          createdAt: "2026-11-03T00:00:00Z",
        },
      ],
    });
    mount("requests");
    expect(screen.queryByRole("link", { name: "Permintaan Bergabung" })).not.toBeInTheDocument();
    expect(await screen.findByText("Disetujui")).toBeInTheDocument();
    expect(screen.getByText("Ditolak")).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: "Kelola Organisasi" })).not.toBeInTheDocument();
  });
  it("shows the admin request tab with scoped review actions", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [admin], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mocks.adminRequests.mockResolvedValue({
      items: [
        {
          id: "r-admin",
          requesterUserId: "u2",
          requesterName: "Pemohon Baru",
          message: "",
          status: "pending",
        },
      ],
    });
    mocks.review.mockResolvedValue({ id: "r-admin", status: "approved" });
    mount("requests");
    expect(screen.getByRole("link", { name: "Permintaan Bergabung" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    expect(await screen.findByText("Pemohon Baru")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Setujui" }));
    await waitFor(() => expect(mocks.review).toHaveBeenCalledWith("org-a", "r-admin", "approve"));
  });
  it("shows invitation guidance when no invitation exists", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mocks.myInvitations.mockResolvedValue({ items: [] });
    mount("invitations");
    expect(
      await screen.findByRole("heading", { name: "Belum ada undangan aktif" }),
    ).toBeInTheDocument();
    expect(screen.getAllByRole("link", { name: "Cari Organisasi" }).length).toBeGreaterThan(1);
  });
  it("shows the authenticated member's real organization profile", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [member], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mocks.profile.mockResolvedValue({
      id: "org-b",
      name: "Organisasi B",
      type: "Lembaga",
      sector: "Pendidikan",
      province: "DKI Jakarta",
      city: "Jakarta Pusat",
      verificationStatus: "verified",
    });
    mount("overview");
    expect(await screen.findByRole("heading", { name: "Organisasi B" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Organisasi Saya" })).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Organisasi dan Onboarding" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();
    expect(mocks.profile).toHaveBeenCalledWith("org-b", expect.any(AbortSignal));
  });
  it("switches the single organization panel between active memberships", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [admin, member], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mocks.profile.mockImplementation(async (id: string) => ({
      id,
      name: id === "org-a" ? "Organisasi A" : "Organisasi B",
      type: "Lembaga",
      verificationStatus: id === "org-a" ? "pending" : "verified",
    }));
    mount("overview");
    expect(await screen.findByRole("heading", { name: "Organisasi A" })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Lihat organisasi"), { target: { value: "org-b" } });
    expect(await screen.findByRole("heading", { name: "Organisasi B" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "Organisasi A" })).not.toBeInTheDocument();
    expect(screen.getByText("Terverifikasi")).toBeInTheDocument();
    expect(mocks.profile).toHaveBeenCalledWith("org-b", expect.any(AbortSignal));
  });
  it("selects only an active membership from a profile-menu link", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: { memberships: [admin, member], pendingJoinRequests: [], pendingInvitations: [] },
    });
    mocks.profile.mockImplementation(async (id: string) => ({
      id,
      name: id === "org-a" ? "Organisasi A" : "Organisasi B",
      type: "Lembaga",
      verificationStatus: "pending",
    }));
    mount("overview", "org-b");
    expect(await screen.findByRole("heading", { name: "Organisasi B" })).toBeInTheDocument();
    expect(screen.getByLabelText("Lihat organisasi")).toHaveValue("org-b");
    expect(mocks.profile).toHaveBeenCalledWith("org-b", expect.any(AbortSignal));
  });
  it("keeps two authorized admin organizations in separate views", async () => {
    mocks.summary.mockReturnValue({
      isPending: false,
      isError: false,
      data: {
        memberships: [
          admin,
          {
            organizationId: "org-c",
            name: "Organisasi C",
            membershipRole: "organization_admin",
            status: "active",
          },
        ],
      },
    });
    mocks.members.mockImplementation(async (id: string) => ({
      items: [
        { userId: id, displayName: id, membershipRole: "organization_admin", status: "active" },
      ],
    }));
    mocks.adminRequests.mockImplementation(async (id: string) => ({
      items: [
        { id, requesterUserId: id, requesterName: `Pemohon ${id}`, message: "", status: "pending" },
      ],
    }));
    mount("manage");
    expect(await screen.findByText("Pemohon org-a")).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText("Organisasi"), { target: { value: "org-c" } });
    expect(await screen.findByText("Pemohon org-c")).toBeInTheDocument();
    expect(screen.queryByText("Pemohon org-a")).not.toBeInTheDocument();
    expect(mocks.adminRequests).toHaveBeenCalledWith("org-c", expect.any(AbortSignal));
  });
});
