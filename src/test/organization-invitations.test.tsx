import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AdminOrganizationInvitations } from "@/components/grazu/organization-invitations";

const mocks = vi.hoisted(() => ({ list: vi.fn(), create: vi.fn(), revoke: vi.fn() }));
vi.mock("@/lib/organization-api", () => ({
  organizationInvitations: mocks.list,
  createOrganizationInvitation: mocks.create,
  revokeOrganizationInvitation: mocks.revoke,
}));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <AdminOrganizationInvitations organizationId="org-a" />
    </QueryClientProvider>,
  );
}
describe("organization invitation management", () => {
  it("creates a shareable member link for the selected organization", async () => {
    mocks.list.mockResolvedValue({ items: [] });
    mocks.create.mockResolvedValue({
      id: "invite-1",
      inviteUrl: "https://grazu.test/invite/organization/token",
      token: "token",
    });
    mount();
    fireEvent.change(screen.getByLabelText("Email penerima"), {
      target: { value: "member@example.test" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Buat Undangan" }));
    await waitFor(() => expect(mocks.create).toHaveBeenCalledWith("org-a", "member@example.test"));
    expect(
      await screen.findByDisplayValue("https://grazu.test/invite/organization/token"),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Salin Tautan" })).toBeInTheDocument();
  });
  it("revokes a pending invitation through its organization API", async () => {
    mocks.list.mockResolvedValue({
      items: [
        {
          id: "invite-2",
          email: "member@example.test",
          status: "pending",
          expiresAt: "2026-11-10T00:00:00Z",
        },
      ],
    });
    mocks.revoke.mockResolvedValue({ id: "invite-2", status: "revoked" });
    mount();
    await screen.findByText("member@example.test");
    fireEvent.click(screen.getByRole("button", { name: "Cabut" }));
    await waitFor(() => expect(mocks.revoke).toHaveBeenCalledWith("org-a", "invite-2"));
  });
});
