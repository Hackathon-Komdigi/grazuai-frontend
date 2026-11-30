import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationMemberManager } from "@/components/grazu/organization-member-manager";

const mocks = vi.hoisted(() => ({
  users: vi.fn(),
  add: vi.fn(),
  change: vi.fn(),
  revoke: vi.fn(),
}));
vi.mock("@/lib/organization-api", () => ({
  eligibleOrganizationUsers: mocks.users,
  addOrganizationMembers: mocks.add,
  changeOrganizationMemberRole: mocks.change,
  revokeOrganizationMember: mocks.revoke,
}));
const admin = {
  userId: "admin-1",
  displayName: "Admin Satu",
  email: "admin@example.test",
  membershipRole: "organization_admin",
  status: "active",
  joinedAt: "2026-11-03T00:00:00Z",
};
function mount(platform: boolean, members = [admin]) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const changed = vi.fn().mockResolvedValue(undefined);
  render(
    <QueryClientProvider client={client}>
      <OrganizationMemberManager
        organizationId="org-a"
        members={members}
        platform={platform}
        onChanged={changed}
      />
    </QueryClientProvider>,
  );
  return changed;
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
describe("organization membership controls", () => {
  it("lets an organization admin add ordinary members only", async () => {
    mocks.users.mockResolvedValue({
      items: [{ id: "user-2", displayName: "Anggota Dua", email: "dua@example.test" }],
    });
    mocks.add.mockResolvedValue({ changed: 1 });
    const changed = mount(false);
    expect(
      screen.queryByRole("button", { name: "Tambah Admin Organisasi" }),
    ).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Jadikan Anggota" })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Tambah Anggota" }));
    fireEvent.focus(screen.getByLabelText(/Cari pengguna/));
    fireEvent.click(await screen.findByRole("option", { name: /Anggota Dua/ }));
    fireEvent.click(screen.getByRole("button", { name: "Tambahkan 1 Anggota" }));
    await waitFor(() =>
      expect(mocks.add).toHaveBeenCalledWith("org-a", ["user-2"], "organization_member"),
    );
    expect(changed).toHaveBeenCalled();
  });
  it("protects the last admin in the platform controls", () => {
    mount(true, [
      admin,
      {
        ...admin,
        userId: "member-1",
        displayName: "Anggota",
        membershipRole: "organization_member",
      },
    ]);
    expect(screen.getByRole("button", { name: "Tambah Admin Organisasi" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Jadikan Anggota" })).toBeDisabled();
    expect(screen.getAllByRole("button", { name: "Nonaktifkan" })[0]).toBeDisabled();
    expect(screen.getByRole("button", { name: "Jadikan Admin" })).toBeEnabled();
  });
});
