import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DashboardTour, availableDashboardTourSteps } from "@/components/grazu/dashboard-tour";
import type { GrazuSession } from "@/lib/grazu-api";

const api = vi.hoisted(() => ({ get: vi.fn(), end: vi.fn() }));
vi.mock("@/lib/dashboard-tour", () => ({
  getDashboardTourStatus: api.get,
  endDashboardTour: api.end,
}));

const session: GrazuSession = {
  user: { id: "new-user" },
  roles: ["client"],
  permissions: ["usecases.read", "policy.read"],
};

function mount() {
  document.body.insertAdjacentHTML(
    "afterbegin",
    '<h1 data-tour="dashboard-welcome">Dashboard</h1><nav class="app-sidebar"><a data-tour-path="/app">Dashboard</a><a data-tour-path="/app/organization">Organisasi Saya</a><a data-tour-path="/app/use-cases">Registrasi Use Case</a><a data-tour-path="/app/policy">Regulasi & Pedoman</a></nav>',
  );
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={client}>
      <DashboardTour session={session} drawerOpen={false} setDrawerOpen={vi.fn()} />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  api.get.mockReset();
  api.end.mockReset();
  Object.defineProperty(HTMLElement.prototype, "scrollIntoView", {
    configurable: true,
    value: vi.fn(),
  });
  vi.spyOn(HTMLElement.prototype, "getClientRects").mockImplementation(
    () => ({ length: 1 }) as DOMRectList,
  );
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.innerHTML = "";
});

describe("dashboard tour", () => {
  it("shows only eligible new users, moves backward and forward, and persists skip", async () => {
    api.get.mockResolvedValue({
      status: "not_started",
      version: 1,
      completedAt: null,
      eligible: true,
    });
    api.end.mockResolvedValue({
      status: "skipped",
      version: 1,
      completedAt: null,
      eligible: false,
    });
    mount();
    expect(await screen.findByRole("dialog")).toHaveTextContent("Selamat Datang di GRAZU-AI!");
    expect(screen.getByRole("button", { name: "Sebelumnya" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "Selanjutnya" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Dashboard");
    fireEvent.click(screen.getByRole("button", { name: "Sebelumnya" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("Selamat Datang di GRAZU-AI!");
    fireEvent.click(screen.getByRole("button", { name: "Lewati Tutorial" }));
    await waitFor(() => expect(api.end).toHaveBeenCalledWith("skipped"));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("does not open for existing accounts and excludes restricted navigation", async () => {
    api.get.mockResolvedValue({
      status: "completed",
      version: 1,
      completedAt: null,
      eligible: false,
    });
    mount();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    const paths = availableDashboardTourSteps({ ...session, permissions: ["policy.read"] }).map(
      (step) => step.path,
    );
    expect(paths).toContain("/app/organization");
    expect(paths).not.toContain("/admin/users");
    expect(paths).not.toContain("/app/risk");
  });

  it("persists completion only at the final step and keeps the tour open on failure", async () => {
    api.get.mockResolvedValue({
      status: "not_started",
      version: 1,
      completedAt: null,
      eligible: true,
    });
    api.end.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce({
      status: "completed",
      version: 1,
      completedAt: "2026-11-03T00:00:00Z",
      eligible: false,
    });
    mount();
    await screen.findByRole("dialog");
    const total = availableDashboardTourSteps(session).length;
    for (let i = 1; i < total; i++)
      fireEvent.click(screen.getByRole("button", { name: "Selanjutnya" }));
    expect(api.end).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("belum dapat disimpan");
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Selesai" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.end).toHaveBeenCalledTimes(2);
  });
});
