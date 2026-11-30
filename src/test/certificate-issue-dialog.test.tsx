import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { CertificateIssueDialog } from "@/components/grazu/certificate-issue-dialog";

const mock = vi.hoisted(() => ({
  items: [] as Array<{
    type: "risk" | "ethics" | "security" | "main";
    status: "active" | "revoked";
    id: string;
    number: string;
  }>,
  issue: vi.fn(async () => ({ issued: 4 })),
  revoke: vi.fn(async () => ({ status: "revoked" })),
  invalidate: vi.fn(async () => ({})),
}));

vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({ isSuccess: true, data: { user: { id: "admin-1" } } }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: ({ queryKey }: { queryKey: string[] }) => ({
    isPending: false,
    isError: false,
    isSuccess: true,
    data:
      queryKey[0] === "certificate-validity-days" ? { validityDays: 360 } : { items: mock.items },
  }),
  useQueryClient: () => ({ invalidateQueries: mock.invalidate }),
}));
vi.mock("@/lib/certificates-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/certificates-api")>()),
  listUseCaseCertificates: vi.fn(),
  issueUseCaseCertificates: mock.issue,
  revokeCertificate: mock.revoke,
}));

beforeEach(() => {
  mock.items = [];
  mock.issue.mockClear();
  mock.revoke.mockClear();
  mock.invalidate.mockClear();
});

describe("penerbitan sertifikat", () => {
  it("mengunci Sertifikat Utama sampai tiga sertifikat asesmen dipilih", async () => {
    render(<CertificateIssueDialog useCaseId="case-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan Sertifikat" }));
    const main = screen.getByRole("checkbox", { name: /Sertifikat Utama/ });
    expect(main).toBeDisabled();
    expect(screen.getByText(/memerlukan tiga sertifikat asesmen/)).toBeInTheDocument();

    fireEvent.click(screen.getByRole("checkbox", { name: "Sertifikat Penilaian Resiko AI" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sertifikat Penilaian Etika AI" }));
    expect(main).toBeDisabled();
    fireEvent.click(screen.getByRole("checkbox", { name: /Sertifikat Asesmen Keamanan AI/ }));
    expect(main).not.toBeDisabled();
    fireEvent.click(main);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan yang Dipilih" }));
    await waitFor(() =>
      expect(mock.issue).toHaveBeenCalledWith(
        "case-1",
        ["risk", "ethics", "security", "main"],
        [],
        expect.objectContaining({ risk: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/) }),
      ),
    );
  });

  it("menganggap sertifikat yang sudah terbit sebagai prasyarat utama", async () => {
    mock.items = [
      { type: "risk", status: "active", id: "risk-id", number: "0000000001" },
      { type: "ethics", status: "active", id: "ethics-id", number: "0000000002" },
      { type: "security", status: "active", id: "security-id", number: "0000000003" },
    ];
    render(<CertificateIssueDialog useCaseId="case-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan Sertifikat" }));
    const main = screen.getByRole("checkbox", { name: /Sertifikat Utama/ });
    await waitFor(() => expect(main).not.toBeDisabled());
    expect(
      screen.getByRole("checkbox", { name: /Sertifikat Penilaian Resiko AI/ }),
    ).not.toBeDisabled();
    fireEvent.click(main);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan yang Dipilih" }));
    await waitFor(() =>
      expect(mock.issue).toHaveBeenCalledWith("case-1", ["main"], [], expect.any(Object)),
    );
  });

  it("meminta penerbitan ulang untuk sertifikat lama dan menyediakan pencabutan", async () => {
    mock.items = [{ type: "risk", status: "active", id: "risk-id", number: "0000000001" }];
    render(<CertificateIssueDialog useCaseId="case-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan Sertifikat" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "Sertifikat Penilaian Resiko AI" }));
    expect(screen.getByText(/Akan diterbitkan ulang/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan yang Dipilih" }));
    await waitFor(() =>
      expect(mock.issue).toHaveBeenCalledWith("case-1", ["risk"], ["risk"], expect.any(Object)),
    );
  });

  it("mencabut sertifikat aktif dengan alasan", async () => {
    mock.items = [{ type: "risk", status: "active", id: "risk-id", number: "0000000001" }];
    render(<CertificateIssueDialog useCaseId="case-1" />);
    fireEvent.click(screen.getByRole("button", { name: "Terbitkan Sertifikat" }));
    fireEvent.click(screen.getByRole("button", { name: "Cabut Sertifikat" }));
    fireEvent.change(screen.getByLabelText("Alasan pencabutan"), {
      target: { value: "Temuan keamanan baru" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Konfirmasi Pencabutan" }));
    await waitFor(() =>
      expect(mock.revoke).toHaveBeenCalledWith("risk-id", "Temuan keamanan baru"),
    );
  });
});
