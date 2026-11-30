import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationInvitationPage } from "@/routes/invite.organization.$token";

const mocks = vi.hoisted(() => ({
  session: vi.fn(),
  resolve: vi.fn(),
  accept: vi.fn(),
  navigate: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({
  createFileRoute: () => (options: object) => ({
    ...options,
    useParams: () => ({ token: "a".repeat(43) }),
  }),
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/lib/grazu-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/grazu-api")>()),
  useGrazuSession: mocks.session,
}));
vi.mock("@/lib/organization-api", () => ({
  resolveOrganizationInvitation: mocks.resolve,
  acceptOrganizationInvitation: mocks.accept,
}));
vi.mock("@/components/grazu/brand", () => ({ Brand: () => <div>GRAZU-AI</div> }));
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
function mount() {
  return render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <OrganizationInvitationPage />
    </QueryClientProvider>,
  );
}
describe("organization invitation link", () => {
  it("shows sign-in and signup actions without accepting an anonymous click", async () => {
    mocks.session.mockReturnValue({ authState: "anonymous" });
    mocks.resolve.mockResolvedValue({ organizationName: "Kementerian ABC", status: "clicked" });
    mount();
    expect(await screen.findByText("Kementerian ABC")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Masuk" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Daftar Akun" })).toBeInTheDocument();
    expect(mocks.accept).not.toHaveBeenCalled();
  });
  it("keeps an unverified account pending after an acceptance attempt", async () => {
    const { GrazuApiError } = await import("@/lib/grazu-api");
    mocks.session.mockReturnValue({ authState: "authenticated" });
    mocks.resolve.mockResolvedValue({ organizationName: "Kementerian ABC", status: "clicked" });
    mocks.accept.mockRejectedValue(
      new GrazuApiError("Verification required", 409, [], "EMAIL_VERIFICATION_REQUIRED"),
    );
    mount();
    fireEvent.click(await screen.findByRole("button", { name: "Terima Undangan" }));
    await waitFor(() =>
      expect(screen.getByText(/masih menunggu verifikasi kepemilikan email/)).toBeInTheDocument(),
    );
    expect(mocks.navigate).not.toHaveBeenCalled();
  });
});
