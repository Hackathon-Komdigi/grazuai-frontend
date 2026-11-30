import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { RegistrationEntry } from "@/components/grazu/registration-entry";

it("menampilkan checkpoint backend tanpa menaikkan persentase saat model menunggu", () => {
  render(<RegistrationEntry
    screen="proposal"
    proposalFile={null}
    onMethod={vi.fn()}
    onFile={vi.fn()}
    onContinue={vi.fn()}
    onBack={vi.fn()}
    onCancel={vi.fn()}
    processingStatus="processing"
    currentStage="mengidentifikasi_produk"
    completedStages={["membaca_dokumen"]}
    overallProgress={20}
    currentStageProgress={0}
    currentTask="Model AI sedang mengekstrak informasi produk, pemanfaatan, teknologi, dan data"
  />);
  expect(screen.getByRole("progressbar", { name: "Progres analisis proposal" })).toHaveAttribute("aria-valuenow", "20");
  expect(screen.getByText(/Membaca dokumen · 100%/)).toBeInTheDocument();
  expect(screen.getByText(/Mengidentifikasi informasi produk · 0%/)).toBeInTheDocument();
  expect(screen.getByText(/Model AI sedang mengekstrak informasi produk/)).toBeInTheDocument();
});

it("memerlukan organisasi sebelum analisis proposal menggunakan kredit", () => {
  const file = new File(["%PDF-1.4"], "proposal.pdf", { type: "application/pdf" });
  const props = {
    screen: "proposal" as const,
    proposalFile: file,
    organizations: [{ id: "org-1", name: "Organisasi Satu" }],
    onMethod: vi.fn(), onFile: vi.fn(), onContinue: vi.fn(), onBack: vi.fn(), onCancel: vi.fn(),
  };
  const view = render(<RegistrationEntry {...props} selectedOrganizationId={null} />);
  expect(screen.getByRole("button", { name: /Analisis Proposal dan Daftarkan Usecase/ })).toBeDisabled();
  view.rerender(<RegistrationEntry {...props} selectedOrganizationId="org-1" />);
  expect(screen.getByRole("button", { name: /Analisis Proposal dan Daftarkan Usecase/ })).toBeEnabled();
});
