import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { AuthPage } from "@/components/grazu/auth-page";
import { rememberOrganizationInvitation } from "@/lib/invitation-continuation";

const mocks = vi.hoisted(() => ({ navigate: vi.fn(), request: vi.fn(), signIn: vi.fn() }));
vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: ReactNode; to: string }) => <a href={to}>{children}</a>,
  useNavigate: () => mocks.navigate,
}));
vi.mock("@/lib/grazu-api", () => ({
  grazuApiConfigured: true,
  grazuRequest: mocks.request,
  signInGrazu: mocks.signIn,
}));

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.clearAllMocks();
  window.sessionStorage.clear();
});

describe("signup success", () => {
  it("replaces the form and redirects after ten seconds without another signup", async () => {
    vi.useFakeTimers();
    mocks.request.mockResolvedValue({});
    const page = render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthPage mode="signup" />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Pengguna Uji" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), {
      target: { value: "valid-password-123" },
    });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), {
      target: { value: "valid-password-123" },
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Daftar/ })));
    expect(screen.getByText("Pendaftaran Berhasil")).toBeInTheDocument();
    expect(screen.queryByLabelText("Kata sandi")).not.toBeInTheDocument();
    expect(screen.getByText(/10 detik/)).toBeInTheDocument();
    expect(mocks.request).toHaveBeenCalledTimes(1);
    for (let second = 0; second < 9; second++) {
      await act(async () => vi.advanceTimersByTime(1000));
    }
    expect(screen.getByText(/1 detik/)).toBeInTheDocument();
    expect(mocks.navigate).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTime(1000));
    expect(mocks.navigate).toHaveBeenCalledWith({ href: "/signin" });
    page.unmount();
  });
  it("keeps an existing return path through the success countdown", async () => {
    vi.useFakeTimers();
    mocks.request.mockResolvedValue({});
    const returnTo = "/app/organization";
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthPage mode="signup" returnTo={returnTo} />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText("Nama lengkap"), { target: { value: "Pengguna Uji" } });
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "user@example.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), {
      target: { value: "valid-password-123" },
    });
    fireEvent.change(screen.getByLabelText("Konfirmasi kata sandi"), {
      target: { value: "valid-password-123" },
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /Daftar/ })));
    for (let second = 0; second < 10; second++) {
      await act(async () => vi.advanceTimersByTime(1000));
    }
    expect(mocks.navigate).toHaveBeenCalledWith({
      href: `/signin?returnTo=${encodeURIComponent(returnTo)}`,
    });
  });
  it("resumes a saved invitation after real sign-in", async () => {
    const token = "c".repeat(43);
    rememberOrganizationInvitation(token);
    mocks.signIn.mockResolvedValue({});
    mocks.request.mockResolvedValue({ user: { id: "user-1" }, roles: ["client"], permissions: [] });
    render(
      <QueryClientProvider client={new QueryClient()}>
        <AuthPage mode="signin" />
      </QueryClientProvider>,
    );
    fireEvent.change(screen.getByLabelText("Email"), { target: { value: "member@example.test" } });
    fireEvent.change(screen.getByLabelText("Kata sandi"), {
      target: { value: "valid-password-123" },
    });
    await act(async () => fireEvent.click(screen.getByRole("button", { name: /^Masuk$/ })));
    expect(mocks.signIn).toHaveBeenCalledWith("member@example.test", "valid-password-123");
    expect(mocks.navigate).toHaveBeenCalledWith({ href: `/invite/organization/${token}` });
  });
});
