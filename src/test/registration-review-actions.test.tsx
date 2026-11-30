import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RegistrationReviewActions } from "@/components/grazu/registration-review";
import type { UseCase } from "@/lib/use-cases";

const mock = vi.hoisted(() => ({
  roles: ["admin"],
  permissions: ["usecases.review"],
  review: vi.fn(async () => ({})),
  invalidate: vi.fn(async () => ({})),
}));

vi.mock("@/lib/grazu-api", () => ({
  useGrazuSession: () => ({
    data: { user: { id: "reviewer-1" }, roles: mock.roles, permissions: mock.permissions },
  }),
}));
vi.mock("@tanstack/react-query", () => ({
  useQueryClient: () => ({ invalidateQueries: mock.invalidate }),
}));
vi.mock("@/lib/use-cases-api", () => ({
  reviewRegisteredUseCase: mock.review,
}));
vi.mock("@/components/grazu/certificate-issue-dialog", () => ({
  CertificateIssueDialog: () => <button type="button">Terbitkan Sertifikat</button>,
}));

const approved = {
  id: "f9944d6e-f9d7-40e5-a2e3-bd9de22f75cd",
  organizationId: "7f131662-320c-4c4a-80c1-50565a0fbc20",
  registrationStatus: "approved",
} as UseCase;

beforeEach(() => {
  mock.roles = ["admin"];
  mock.permissions = ["usecases.review"];
  mock.review.mockClear();
  mock.invalidate.mockClear();
});

describe("aksi review registrasi", () => {
  it.each(["admin", "superadmin"])("mengizinkan %s membuka kembali persetujuan", async (role) => {
    mock.roles = [role];
    const view = render(<RegistrationReviewActions uc={approved} inline />);
    fireEvent.click(screen.getByRole("button", { name: "Ubah Persetujuan" }));
    await waitFor(() => expect(mock.review).toHaveBeenCalledWith(approved.id, "reopen", ""));
    expect(mock.invalidate).toHaveBeenCalled();

    view.rerender(
      <RegistrationReviewActions uc={{ ...approved, registrationStatus: "under_review" }} />,
    );
    expect(screen.getByRole("button", { name: "Setujui" })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Tolak" })).toBeInTheDocument();
  });

  it.each([
    { roles: ["client"], permissions: ["usecases.review"] },
    { roles: ["admin"], permissions: [] },
  ])("menyembunyikan aksi tanpa role dan izin platform", ({ roles, permissions }) => {
    mock.roles = roles;
    mock.permissions = permissions;
    render(<RegistrationReviewActions uc={approved} inline />);
    expect(screen.queryByRole("button", { name: "Ubah Persetujuan" })).not.toBeInTheDocument();
  });
});
