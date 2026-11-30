import { cleanup, render, screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationStatusSection } from "@/components/grazu/organization-status-section";

const mocks = vi.hoisted(() => ({ summary: vi.fn(), refetch: vi.fn() }));
vi.mock("@/lib/organization-api", () => ({ useOrganizationSummary: mocks.summary }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to, search }: { children: ReactNode; to: string; search?: { mode?: string } }) => (
    <a href={search?.mode ? `${to}?mode=${search.mode}` : to}>{children}</a>
  ),
}));
afterEach(() => { cleanup(); vi.clearAllMocks(); });

function setSummary(data: object) {
  mocks.summary.mockReturnValue({
    authState: "authenticated",
    isPending: false,
    isError: false,
    isSuccess: true,
    refetch: mocks.refetch,
    data,
  });
}

describe("organization status on /app", () => {
  it("shows create and search destinations for a user without membership", () => {
    setSummary({ hasActiveMembership: false, memberships: [], pendingJoinRequests: [] });
    render(<OrganizationStatusSection />);
    expect(screen.getByRole("heading", { name: "Mulai dengan Organisasi Anda" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Buat Organisasi Baru" })).toHaveAttribute("href", "/app/organization?mode=create");
    expect(screen.getByRole("link", { name: "Cari dan Gabung Organisasi" })).toHaveAttribute("href", "/app/organization?mode=search");
  });
  it("shows the pending organization and review state", () => {
    setSummary({ hasActiveMembership: false, memberships: [], pendingJoinRequests: [{ id: "r1", organizationId: "o1", organizationName: "Kementerian ABC", status: "pending" }] });
    render(<OrganizationStatusSection />);
    expect(screen.getByText("Kementerian ABC")).toBeInTheDocument();
    expect(screen.getByText(/menunggu persetujuan administrator organisasi/)).toBeInTheDocument();
  });
  it("shows active membership with an admin management link", () => {
    setSummary({ hasActiveMembership: true, memberships: [{ organizationId: "o1", name: "Kementerian ABC", membershipRole: "organization_admin", status: "active" }], pendingJoinRequests: [] });
    render(<OrganizationStatusSection />);
    expect(screen.getByRole("heading", { name: "Organisasi Anda" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Kelola organisasi" })).toHaveAttribute("href", "/app/organization");
    expect(screen.queryByText("Mulai dengan Organisasi Anda")).not.toBeInTheDocument();
  });
  it("does not infer no membership while loading or after an API error", () => {
    mocks.summary.mockReturnValue({ authState: "authenticated", isPending: true });
    const view = render(<OrganizationStatusSection />);
    expect(screen.getByText("Memuat status organisasi Anda…")).toBeInTheDocument();
    mocks.summary.mockReturnValue({ authState: "authenticated", isPending: false, isError: true, refetch: mocks.refetch });
    view.rerender(<OrganizationStatusSection />);
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.queryByText("Mulai dengan Organisasi Anda")).not.toBeInTheDocument();
  });
});
