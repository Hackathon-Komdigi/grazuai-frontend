import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ProfileMenu } from "@/components/grazu/profile-menu";

const mocks = vi.hoisted(() => ({
  navigate: vi.fn(),
  session: vi.fn(),
  summary: vi.fn(),
  signOut: vi.fn(),
}));
vi.mock("@tanstack/react-router", () => ({ useNavigate: () => mocks.navigate }));
vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: mocks.session,
  signOutGrazu: mocks.signOut,
  GrazuApiError: class extends Error {},
}));
vi.mock("@/lib/organization-api", () => ({ useOrganizationSummary: mocks.summary }));
vi.mock("@/lib/user-settings", () => ({
  useUserSettings: () => ({ preferences: { theme: "system" } }),
  applyThemeToDocument: vi.fn(),
}));
vi.mock("@/components/grazu/account-avatar", () => ({ AccountAvatar: () => <span>Avatar</span> }));
vi.mock("@/components/ui/dropdown-menu", () => ({
  DropdownMenu: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuTrigger: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuContent: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuLabel: ({ children }: { children: ReactNode }) => <div>{children}</div>,
  DropdownMenuSeparator: () => <hr />,
  DropdownMenuItem: ({
    children,
    onSelect,
    disabled,
  }: {
    children: ReactNode;
    onSelect?: (event: { preventDefault: () => void }) => void;
    disabled?: boolean;
  }) => (
    <button
      type="button"
      disabled={disabled}
      onClick={() => onSelect?.({ preventDefault: () => {} })}
    >
      {children}
    </button>
  ),
}));

const activeSession = {
  authState: "authenticated",
  data: {
    user: { id: "user-1", displayName: "Pengguna Uji", email: "uji@example.test" },
    roles: ["client"],
    permissions: [],
  },
};
function mount() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <ProfileMenu />
    </QueryClientProvider>,
  );
}
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("profile organization menu", () => {
  it("shows create and search actions only after a successful empty response", () => {
    mocks.session.mockReturnValue(activeSession);
    mocks.summary.mockReturnValue({
      isSuccess: true,
      isPending: false,
      isError: false,
      data: { memberships: [] },
    });
    mount();
    expect(screen.getByText("Belum bergabung dengan organisasi.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Buat Organisasi Baru" }));
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/app/organization",
      search: { mode: "create" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Cari Organisasi" }));
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/app/organization",
      search: { mode: "search" },
    });
    expect(screen.getByRole("button", { name: "Profil Saya" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Pengaturan Akun" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Keluar" })).toBeInTheDocument();
  });

  it("shows one active organization with its role and navigates to its selection", () => {
    mocks.session.mockReturnValue(activeSession);
    mocks.summary.mockReturnValue({
      isSuccess: true,
      isPending: false,
      isError: false,
      data: {
        memberships: [
          {
            organizationId: "org-1",
            name: "Qwen AI",
            membershipRole: "organization_admin",
            status: "active",
          },
        ],
      },
    });
    mount();
    expect(screen.getByText("Admin Organisasi")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Qwen AI/ }));
    expect(mocks.navigate).toHaveBeenCalledWith({
      to: "/app/organization",
      search: { mode: "overview", organizationId: "org-1" },
    });
  });

  it("shows multiple active organizations without inactive records", () => {
    mocks.session.mockReturnValue(activeSession);
    mocks.summary.mockReturnValue({
      isSuccess: true,
      isPending: false,
      isError: false,
      data: {
        memberships: [
          {
            organizationId: "org-1",
            name: "Organisasi Pertama",
            membershipRole: "organization_admin",
            status: "active",
          },
          {
            organizationId: "org-2",
            name: "Organisasi Kedua",
            membershipRole: "organization_member",
            status: "active",
          },
          {
            organizationId: "org-3",
            name: "Organisasi Lama",
            membershipRole: "organization_member",
            status: "revoked",
          },
        ],
      },
    });
    mount();
    expect(screen.getByText("Organisasi Pertama")).toBeInTheDocument();
    expect(screen.getByText("Organisasi Kedua")).toBeInTheDocument();
    expect(screen.getByText("Anggota Organisasi")).toBeInTheDocument();
    expect(screen.queryByText("Organisasi Lama")).not.toBeInTheDocument();
  });

  it("keeps loading and API errors separate from the empty state", () => {
    mocks.session.mockReturnValue(activeSession);
    mocks.summary.mockReturnValue({
      isSuccess: false,
      isPending: false,
      isError: true,
      refetch: vi.fn(),
    });
    const { rerender } = mount();
    expect(screen.getByText("Informasi organisasi belum dapat dimuat.")).toBeInTheDocument();
    expect(screen.queryByText("Belum bergabung dengan organisasi.")).not.toBeInTheDocument();
    mocks.summary.mockReturnValue({ isSuccess: false, isPending: true, isError: false });
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <ProfileMenu />
      </QueryClientProvider>,
    );
    expect(screen.getByText("Memuat keanggotaan organisasi…")).toBeInTheDocument();
  });
});
