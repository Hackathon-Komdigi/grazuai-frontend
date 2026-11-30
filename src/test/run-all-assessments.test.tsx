import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { RunAllAssessments } from "@/components/grazu/run-all-assessments";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

const state = vi.hoisted(() => ({
  admin: false,
  balance: 4,
  risk: vi.fn(async () => ({})),
  ethics: vi.fn(async () => ({})),
  redTeam: vi.fn(async () => ({})),
  devsecops: vi.fn(async () => ({})),
}));
vi.mock("@/lib/grazu-api", () => ({ useGrazuSession: () => ({ data: { roles: state.admin ? ["admin"] : ["client"] } }) }));
vi.mock("@/lib/organization-api", () => ({ useOrganizationSummary: () => ({ data: { memberships: [{ organizationId: "org-1", aiCredit: state.balance }] } }) }));
vi.mock("@tanstack/react-query", () => ({ useQueryClient: () => ({ invalidateQueries: vi.fn(async () => {}) }) }));
vi.mock("@/lib/risk-assessment-api", () => ({ queueRiskRun: state.risk }));
vi.mock("@/lib/ethics-assessment-api", () => ({ queueEthicsRun: state.ethics }));
vi.mock("@/lib/red-teaming-api", () => ({ requestDefaultRedTeamRun: state.redTeam }));
vi.mock("@/lib/devsecops-api", () => ({ startDevSecOpsScan: state.devsecops }));

const record = (complete: boolean) => ({
  id: "case-1",
  organizationId: "org-1",
  title: "Use case uji",
  data: { supportingRepositoryUrl: complete ? "https://github.com/org/repo" : "" },
  llmConfiguration: complete ? { endpoint: { url: "https://model.example/v1" } } : undefined,
}) as unknown as RegisteredUseCase;

afterEach(() => {
  cleanup();
  state.admin = false;
  state.balance = 4;
  state.risk.mockClear();
  state.ethics.mockClear();
  state.redTeam.mockClear();
  state.devsecops.mockClear();
});

describe("Jalankan Semua Asesmen", () => {
  it("menonaktifkan asesmen yang kekurangan repositori atau endpoint", () => {
    render(<RunAllAssessments record={record(false)} />);
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Semua Asesmen" }));
    expect(screen.getByRole("checkbox", { name: /Penilaian Risiko/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /Penilaian Etika/ })).toBeChecked();
    expect(screen.getByRole("checkbox", { name: /AI Red Teaming/ })).toBeDisabled();
    expect(screen.getByRole("checkbox", { name: /AI DevSecOps/ })).toBeDisabled();
    expect(screen.getByText(/menggunakan 2 Kredit AI/)).toBeInTheDocument();
    expect(state.risk).not.toHaveBeenCalled();
  });

  it("menjalankan empat asesmen yang dipilih setelah persetujuan", async () => {
    render(<RunAllAssessments record={record(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Semua Asesmen" }));
    expect(screen.getAllByRole("checkbox")).toHaveLength(4);
    for (const checkbox of screen.getAllByRole("checkbox")) expect(checkbox).toBeChecked();
    fireEvent.click(screen.getByRole("button", { name: "Setuju Jalankan Asesmen" }));
    await waitFor(() => expect(state.devsecops).toHaveBeenCalledTimes(1));
    expect(state.risk).toHaveBeenCalledTimes(1);
    expect(state.ethics).toHaveBeenCalledTimes(1);
    expect(state.redTeam).toHaveBeenCalledTimes(1);
  });

  it("membolehkan admin platform meski saldo organisasi nol", () => {
    state.admin = true;
    state.balance = 0;
    render(<RunAllAssessments record={record(true)} />);
    fireEvent.click(screen.getByRole("button", { name: "Jalankan Semua Asesmen" }));
    expect(screen.getByText(/tidak mengurangi Kredit AI organisasi/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Setuju Jalankan Asesmen" })).toBeEnabled();
  });
});
