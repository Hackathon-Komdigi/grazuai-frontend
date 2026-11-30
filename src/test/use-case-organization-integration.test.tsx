import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { OrganizationSelect } from "@/components/grazu/organization-select";
import { addUseCase, canEditUseCase, getUseCases } from "@/lib/use-cases";

globalThis.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
Element.prototype.scrollIntoView = vi.fn();
vi.mock("@/lib/admin-orgs", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/admin-orgs")>()),
  useOrganizations: () => [{ id: "ORG-LOCAL", name: "Organisasi Lokal", isActive: true }],
}));
afterEach(() => cleanup());
const organizationId = "f6093f93-a45a-420c-a65a-263489df14fb";
const registrationId = "747c13d0-5a16-42dc-826f-ac8f0e29d898";
describe("use case organization integration", () => {
  it("shows only authorized API options in the existing organization selector", () => {
    const choose = vi.fn();
    render(
      <OrganizationSelect
        id="org"
        value={null}
        onChange={choose}
        options={[{ id: organizationId, name: "Organisasi Database", isActive: true }]}
      />,
    );
    fireEvent.click(screen.getByRole("combobox", { name: "Nama organisasi" }));
    expect(screen.getByText("Organisasi Database")).toBeInTheDocument();
    expect(screen.queryByText("Organisasi Lokal")).not.toBeInTheDocument();
    fireEvent.click(screen.getByText("Organisasi Database"));
    expect(choose).toHaveBeenCalledWith(organizationId);
  });
  it("retains the authoritative organization and registration IDs in the local workflow", () => {
    const source = getUseCases()[0]!;
    const record = addUseCase(
      {
        ...source,
        name: "Produk organisasi terdaftar",
        org: "Organisasi Database",
        organizationId,
        province: "DKI Jakarta",
        city: "Jakarta Pusat",
        provinceCode: null,
        cityCode: null,
        regionScope: null,
      },
      { actorId: "user-1", name: "Perwakilan", role: "client", orgKey: "Organisasi Database" },
      { id: organizationId, name: "Organisasi Database", registrationId },
    );
    expect(record.id).toBe(registrationId);
    expect(record.organizationId).toBe(organizationId);
    expect(canEditUseCase(record, "client", "", [organizationId])).toBe(true);
    expect(canEditUseCase(record, "client", "", [])).toBe(false);
  });
});
