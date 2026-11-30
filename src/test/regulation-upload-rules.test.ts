import { beforeEach, describe, expect, it } from "vitest";
import {
  canConsumeRegulation,
  categoryIdByName,
  getRegulatoryDocuments,
  publicRegulationView,
  REGULATION_MAX_FILE_BYTES,
  regulationActions,
  regulationPermissions,
  resetRegulatoryDocuments,
  validateRegulationDraft,
  validateRegulationFile,
  type RegulationDraft,
} from "@/lib/regulations";

const draft: RegulationDraft = {
  title: "UU",
  description: "Pedoman regulasi",
  categoryId: "uu",
  publicationStatus: "draft",
  accessLevel: "public",
  indexingStatus: "not_indexed",
  fileName: "regulasi.pdf",
  fileSize: 100,
  fileMimeType: "application/pdf",
  internalNotes: "Catatan khusus administrator",
};
describe("regulatory document requirements", () => {
  beforeEach(resetRegulatoryDocuments);
  it("accepts only PDF, DOCX and TXT, including uppercase extensions", () => {
    for (const [name, mime] of [
      ["file.PDF", "application/pdf"],
      ["file.docx", "application/vnd.openxmlformats-officedocument.wordprocessingml.document"],
      ["file.txt", "text/plain"],
    ])
      expect(validateRegulationFile(name ?? "", 100, mime)).toBeNull();
    expect(validateRegulationFile("file.doc", 100)).not.toBeNull();
  });
  it("validates available MIME and permits absent MIME", () => {
    expect(validateRegulationFile("a.pdf", 100, "text/plain")).not.toBeNull();
    expect(validateRegulationFile("a.pdf", 100, "")).toBeNull();
  });
  it("enforces the configurable 20 MB per-file default including the boundary", () => {
    expect(REGULATION_MAX_FILE_BYTES).toBe(20 * 1024 * 1024);
    expect(validateRegulationFile("a.pdf", 20 * 1024 * 1024)).toBeNull();
    expect(validateRegulationFile("a.pdf", 20 * 1024 * 1024 + 1)).not.toBeNull();
    expect(validateRegulationFile("a.pdf", 101, undefined, 100)).not.toBeNull();
    expect(validateRegulationFile("a.pdf", 0)).not.toBeNull();
  });
  it("requires all six mandatory fields even for drafts", () => {
    expect(validateRegulationDraft(draft)).toEqual({});
    for (const key of [
      "title",
      "description",
      "categoryId",
      "publicationStatus",
      "accessLevel",
      "fileName",
    ] as const) {
      const invalid: Partial<RegulationDraft> = { ...draft };
      delete invalid[key];
      expect(validateRegulationDraft(invalid)[key]).toBeTruthy();
    }
  });
  it("revalidates file metadata when saving", () => {
    expect(() =>
      regulationActions.create({ ...draft, fileSize: 20 * 1024 * 1024 + 1 }, "superadmin"),
    ).toThrow();
    expect(() =>
      regulationActions.create({ ...draft, fileMimeType: "text/plain" }, "superadmin"),
    ).toThrow();
  });
  it("keeps all four machine statuses independent of access and starts no indexing", () => {
    for (const publicationStatus of ["draft", "needs_review", "published", "archived"] as const) {
      const saved = regulationActions.create(
        { ...draft, publicationStatus, accessLevel: "internal" },
        "superadmin",
      );
      expect(saved.publicationStatus).toBe(publicationStatus);
      expect(saved.accessLevel).toBe("internal");
      expect(saved.indexingStatus).toBe("not_indexed");
      expect(getRegulatoryDocuments()).toContain(saved);
    }
  });
  it("does not authorize publication by requesting review", () => {
    expect(
      regulationActions.create({ ...draft, publicationStatus: "needs_review" }, "admin")
        .publicationStatus,
    ).toBe("needs_review");
    expect(() =>
      regulationActions.create({ ...draft, publicationStatus: "published" }, "admin"),
    ).toThrow();
    expect(regulationPermissions("superadmin").publish).toBe(true);
    expect(regulationPermissions("client").publish).toBe(false);
  });
  it("enforces archive permissions at the mock repository", () => {
    expect(() => regulationActions.archive("REG-001", "admin")).toThrow();
    regulationActions.archive("REG-001", "superadmin");
    expect(getRegulatoryDocuments().find((d) => d.id === "REG-001")?.publicationStatus).toBe(
      "archived",
    );
  });
  it("requires names with maximum 60 characters and case-insensitive uniqueness", () => {
    expect(regulationActions.addCategory("", "empty").ok).toBe(false);
    expect(regulationActions.addCategory("A".repeat(60), "sixty").ok).toBe(true);
    expect(regulationActions.addCategory("B".repeat(61), "sixty-one").ok).toBe(false);
    expect(regulationActions.addCategory("  sop  ", "sop-new").ok).toBe(false);
  });
  it("requires unique slugs and resolves newly created category selection synchronously", () => {
    expect(regulationActions.addCategory("Surat Edaran", "sop").ok).toBe(false);
    const result = regulationActions.addCategory("Surat Edaran", "surat-edaran");
    expect(result.ok).toBe(true);
    expect(categoryIdByName("Surat Edaran")).toBe("surat-edaran");
  });
  it("excludes internal notes from consumer and vector projections", () => {
    const doc = regulationActions.create(draft, "superadmin");
    expect(publicRegulationView(doc)).not.toHaveProperty("internalNotes");
    expect(doc.internalNotes).toBe(draft.internalNotes);
    expect(regulationPermissions("admin").viewInternalNotes).toBe(false);
    expect(regulationPermissions("client").viewInternalNotes).toBe(false);
  });
  it("requires publication for every access level", () => {
    const doc = regulationActions.create(draft, "superadmin");
    for (const publicationStatus of ["draft", "needs_review", "archived"] as const)
      expect(canConsumeRegulation({ ...doc, publicationStatus }, "staff", true)).toBe(false);
  });
  it("allows published public documents to guests", () => {
    const doc = regulationActions.create(
      { ...draft, publicationStatus: "published" },
      "superadmin",
    );
    expect(canConsumeRegulation(doc, "guest")).toBe(true);
  });
  it("requires login and explicit permission for registered access", () => {
    const doc = regulationActions.create(
      { ...draft, publicationStatus: "published", accessLevel: "registered" },
      "superadmin",
    );
    expect(canConsumeRegulation(doc, "guest", true)).toBe(false);
    expect(canConsumeRegulation(doc, "user")).toBe(false);
    expect(canConsumeRegulation(doc, "user", true)).toBe(true);
  });
  it("requires staff and explicit permission for internal access", () => {
    const doc = regulationActions.create(
      { ...draft, publicationStatus: "published", accessLevel: "internal" },
      "superadmin",
    );
    expect(canConsumeRegulation(doc, "user", true)).toBe(false);
    expect(canConsumeRegulation(doc, "staff")).toBe(false);
    expect(canConsumeRegulation(doc, "staff", true)).toBe(true);
  });
});
