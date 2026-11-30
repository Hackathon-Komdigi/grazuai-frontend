import { beforeEach, describe, expect, it } from "vitest";
import {
  filterRegulations,
  getRegulatoryDocuments,
  regulationActions,
  regulationPermissions,
  regulationStats,
  resetRegulatoryDocuments,
} from "@/lib/regulations";

describe("regulations", () => {
  beforeEach(() => resetRegulatoryDocuments());
  it("derives stats from the shared dataset", () => {
    expect(regulationStats(getRegulatoryDocuments())).toEqual({
      total: 8,
      published: 4,
      needsReview: 2,
      indexed: 4,
    });
  });
  it("filters by search, category and indexing status independently of publication", () => {
    const all = getRegulatoryDocuments();
    expect(filterRegulations(all, { q: "27" }).map((d) => d.id)).toContain("REG-001");
    expect(filterRegulations(all, { categoryId: "perpres" })).toHaveLength(2);
    expect(
      filterRegulations(all, { publicationStatus: "archived", indexingStatus: "indexed" }),
    ).toHaveLength(1);
  });
  it("archives and only superadmin may create/archive", () => {
    regulationActions.archive("REG-001", "superadmin");
    expect(getRegulatoryDocuments().find((d) => d.id === "REG-001")?.publicationStatus).toBe(
      "archived",
    );
    expect(regulationPermissions("client")).toMatchObject({
      create: false,
      edit: false,
      archive: false,
    });
    expect(regulationPermissions("admin")).toMatchObject({
      create: true,
      edit: true,
      publish: false,
    });
    expect(regulationPermissions("superadmin").archive).toBe(true);
  });
});

import {
  canConsumeRegulation,
  publicRegulationView,
  validateRegulationFile,
} from "@/lib/regulations";

describe("regulation upload", () => {
  beforeEach(() => resetRegulatoryDocuments());
  const draft = {
    title: "Pedoman Baru AI",
    description: "Deskripsi",
    categoryId: "sop",
    publicationStatus: "needs_review" as const,
    accessLevel: "registered" as const,
    indexingStatus: "not_indexed" as const,
    fileName: "a.pdf",
    fileSize: 100,
    internalNotes: "rahasia",
  };
  it("validates file format, MIME and 20 MB limit", () => {
    expect(validateRegulationFile("a.pdf", 100, "application/pdf")).toBeNull();
    expect(validateRegulationFile("a.png", 100)).not.toBeNull();
    expect(validateRegulationFile("a.pdf", 100, "text/plain")).not.toBeNull();
    expect(validateRegulationFile("a.txt", 20 * 1024 * 1024 + 1)).toContain("20 MB");
  });
  it("creates documents in the shared list; only publishers may publish", () => {
    const d = regulationActions.create(draft, "admin");
    expect(getRegulatoryDocuments()[0]?.id).toBe(d.id);
    expect(() =>
      regulationActions.create({ ...draft, publicationStatus: "published" }, "admin"),
    ).toThrow();
    expect(() => regulationActions.create(draft, "client")).toThrow();
    expect(
      regulationActions.create({ ...draft, publicationStatus: "published" }, "superadmin")
        .indexingStatus,
    ).toBe("not_indexed");
  });
  it("rejects duplicate categories case-insensitively and selects new ones by id", () => {
    expect(regulationActions.addCategory("sop", "sop-2").ok).toBe(false);
    expect(regulationActions.addCategory("Surat Edaran", "sop").ok).toBe(false);
    const r = regulationActions.addCategory("Surat Edaran", "surat-edaran");
    expect(r.ok && r.category.id).toBe("surat-edaran");
  });
  it("hides internal notes from public views and gates consumption", () => {
    const d = regulationActions.create(draft, "admin");
    expect("internalNotes" in publicRegulationView(d)).toBe(false);
    expect(canConsumeRegulation(d, "user")).toBe(false);
    expect(canConsumeRegulation({ ...d, publicationStatus: "published" }, "guest")).toBe(false);
    expect(canConsumeRegulation({ ...d, publicationStatus: "published" }, "user")).toBe(false);
    expect(canConsumeRegulation({ ...d, publicationStatus: "published" }, "user", true)).toBe(true);
  });
});
