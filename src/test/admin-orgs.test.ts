import { beforeEach, describe, expect, it } from "vitest";
import {
  getOrganizations,
  orgAdminActions,
  resetOrganizations,
  seedOrganizations,
  validateOrganization,
  type OrganizationInput,
} from "@/lib/admin-orgs";
import { getAdminUsers } from "@/lib/admin-users";
import { getUseCases } from "@/lib/use-cases";
const base: OrganizationInput = {
  name: "Dinas Baru",
  type: "Swasta",
  sector: "Teknologi",
  regionScope: "REGIONAL",
  provinceCode: "32",
  cityCode: "32.73",
  verificationStatus: "pending",
  isActive: true,
};
describe("organization master data", () => {
  beforeEach(() => resetOrganizations());
  it("rejects duplicate names ignoring case and spacing", () => {
    expect(
      validateOrganization({ ...base, name: "  bank   NUSANTARA " }, getOrganizations()).name,
    ).toBeDefined();
  });
  it("validates email, phone, website and region", () => {
    const e = validateOrganization(
      { ...base, contactEmail: "x", contactPhone: "12", website: "abc", cityCode: "31.71" },
      getOrganizations(),
    );
    expect(Object.keys(e).sort()).toEqual(["city", "contactEmail", "contactPhone", "website"]);
  });
  it("create assigns a new id; edit keeps id and link key", () => {
    const rec = orgAdminActions.create(base);
    expect(rec.id).toBe("ORG-010");
    const seed = getOrganizations()[0];
    if (!seed) throw new Error("Missing seed");
    const up = orgAdminActions.update(seed.id, { ...base, name: "Kementerian Baru" });
    expect(up.id).toBe(seed.id);
    expect(up.key).toBe("Kementerian Pelayanan Publik");
  });
  it("verification and activation are independent", () => {
    orgAdminActions.setActive("ORG-001", false);
    const o = getOrganizations().find((x) => x.id === "ORG-001");
    if (!o) throw new Error("Missing organization");
    expect(o.verificationStatus).toBe("verified");
    expect(o.isActive).toBe(false);
  });
  it("requires name, type and sector", () => {
    const e = validateOrganization(
      { ...base, name: " ", type: " ", sector: " " },
      getOrganizations(),
    );
    expect(Object.keys(e).sort()).toEqual(["name", "sector", "type"]);
  });
  it("keeps visible name capitalization and rejects duplicate edits", () => {
    const rec = orgAdminActions.create({ ...base, name: "  DiNas   Baru " });
    expect(rec.name).toBe("DiNas Baru");
    expect(
      validateOrganization({ ...base, name: "DINAS BARU" }, getOrganizations(), rec.id),
    ).toEqual({});
    expect(() => orgAdminActions.update(rec.id, { ...base, name: "bank nusantara" })).toThrow();
  });
  it("preserves all seed identities, member and product links after rename", () => {
    const members = getAdminUsers()
      .filter((u) => u.org === "Kementerian Pelayanan Publik")
      .map((u) => u.id);
    const products = getUseCases()
      .filter((u) => u.org === "Kementerian Pelayanan Publik")
      .map((u) => u.id);
    expect(members.length).toBeGreaterThan(0);
    expect(products.length).toBeGreaterThan(0);
    const updated = orgAdminActions.update("ORG-001", { ...base, name: "Kementerian Baru" });
    expect(getOrganizations().map((o) => [o.id, o.key])).toEqual(
      seedOrganizations.map((o) => [o.id, o.key]),
    );
    expect(
      getAdminUsers()
        .filter((u) => u.org === updated.key)
        .map((u) => u.id),
    ).toEqual(members);
    expect(
      getUseCases()
        .filter((u) => u.org === updated.key)
        .map((u) => u.id),
    ).toEqual(products);
    expect(updated.createdAt).toBe(seedOrganizations[0]?.createdAt);
    expect(updated.notes).toEqual(["Dokumen legalitas lengkap."]);
  });
  it("uses identity-based keys for new records even when a legacy name is reused", () => {
    orgAdminActions.update("ORG-001", { ...base, name: "Kementerian Baru" });
    const rec = orgAdminActions.create({ ...base, name: "Kementerian Pelayanan Publik" });
    expect(rec.key).toBe("ORG-010");
    expect(new Set(getOrganizations().map((o) => o.key)).size).toBe(10);
  });
  it("rejects malformed website URLs", () => {
    expect(
      validateOrganization({ ...base, website: "https://example.com:bad" }, getOrganizations())
        .website,
    ).toBeDefined();
    expect(
      validateOrganization({ ...base, website: "https://example.org/path?q=1" }, getOrganizations())
        .website,
    ).toBeUndefined();
  });
  it("validates regional scope and accepts global and national selections", () => {
    expect(
      validateOrganization({ ...base, regionScope: "GLOBAL" }, getOrganizations()).province,
    ).toBeDefined();
    for (const scope of ["GLOBAL", "NATIONAL"] as const) {
      expect(
        validateOrganization(
          { ...base, regionScope: scope, provinceCode: scope, cityCode: scope },
          getOrganizations(),
        ),
      ).toEqual({});
    }
  });
  it("keeps stored edits and restores missing seeds without duplicated IDs", () => {
    const seed = seedOrganizations[0];
    if (!seed) throw new Error("Missing seed");
    window.localStorage.setItem(
      "grazu.organizations.v1",
      JSON.stringify([
        { ...seed, name: "Nama Tersimpan" },
        { ...seed, name: "Duplikat" },
        { id: "bad", key: "bad" },
      ]),
    );
    orgAdminActions.create(base);
    expect(getOrganizations().find((o) => o.id === "ORG-001")?.name).toBe("Nama Tersimpan");
    expect(getOrganizations()).toHaveLength(10);
    expect(JSON.parse(window.localStorage.getItem("grazu.organizations.v1") ?? "[]")).toHaveLength(
      10,
    );
  });
  it("loads stored edits before an update instead of overwriting with seeds", () => {
    const seed = seedOrganizations[0];
    if (!seed) throw new Error("Missing seed");
    window.localStorage.setItem(
      "grazu.organizations.v1",
      JSON.stringify([{ ...seed, name: "Tersimpan", address: "Alamat lama" }]),
    );
    const updated = orgAdminActions.update("ORG-002", { ...base, name: "RS Baru" });
    expect(updated.id).toBe("ORG-002");
    expect(getOrganizations().find((o) => o.id === "ORG-001")?.address).toBe("Alamat lama");
  });
  it("rejects an invalid email without adding a record", () => {
    expect(
      validateOrganization({ ...base, contactEmail: "alamat@" }, getOrganizations()).contactEmail,
    ).toBeDefined();
    expect(() => orgAdminActions.create({ ...base, contactEmail: "alamat@" })).toThrow();
    expect(getOrganizations()).toHaveLength(9);
  });
  it("rejects a nonnumeric phone and accepts an Indonesian contact number", () => {
    expect(
      validateOrganization({ ...base, contactPhone: "+62812abc789" }, getOrganizations())
        .contactPhone,
    ).toBeDefined();
    expect(
      validateOrganization({ ...base, contactPhone: "+62 812-3456-7890" }, getOrganizations())
        .contactPhone,
    ).toBeUndefined();
  });
  it("rejects an unknown province", () => {
    expect(
      validateOrganization({ ...base, provinceCode: "99" }, getOrganizations()).province,
    ).toBeDefined();
  });
  it("preserves records when duplicate creation fails", () => {
    const before = getOrganizations();
    expect(() => orgAdminActions.create({ ...base, name: " BANK   nusantara " })).toThrow();
    expect(getOrganizations()).toEqual(before);
  });
  it("updates all editable fields and keeps administrative metadata", () => {
    const rec = orgAdminActions.create(base);
    const input: OrganizationInput = {
      ...base,
      name: "Organisasi Global",
      type: "Akademik",
      sector: "Pendidikan",
      regionScope: "GLOBAL",
      provinceCode: "GLOBAL",
      cityCode: "GLOBAL",
      address: "Jalan Pendidikan 1",
      contactEmail: "kontak@example.org",
      contactPhone: "081234567890",
      website: "https://example.org",
      verificationStatus: "rejected",
      isActive: false,
    };
    const updated = orgAdminActions.update(rec.id, input);
    expect(updated).toMatchObject(input);
    expect(updated.id).toBe("ORG-010");
    expect(updated.key).toBe(rec.key);
    expect(updated.createdAt).toBe(rec.createdAt);
    expect(updated.notes).toEqual(rec.notes);
  });
  it("persists verification separately from activation across every verification state", () => {
    for (const status of ["pending", "verified", "needs_revision", "rejected"] as const) {
      orgAdminActions.setVerification("ORG-001", status, "Catatan uji.");
      orgAdminActions.setActive("ORG-001", false);
      const stored = JSON.parse(window.localStorage.getItem("grazu.organizations.v1") ?? "[]");
      expect(stored.find((o: { id: string }) => o.id === "ORG-001")).toMatchObject({
        verificationStatus: status,
        isActive: false,
      });
    }
  });
});
