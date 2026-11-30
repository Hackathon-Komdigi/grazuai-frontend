import { describe, expect, it } from "vitest";
import { canManagePolicy } from "@/lib/grazu-api";
import { metadataParameters, metadataPayload } from "@/lib/policy-metadata-api";

describe("connected policy metadata contract", () => {
  it("requires the actual policy.manage session permission", () => {
    expect(canManagePolicy({ user: { id: "reader" }, permissions: ["policy.read"] })).toBe(false);
    expect(canManagePolicy()).toBe(false);
    expect(canManagePolicy({ user: { id: "manager" }, permissions: ["policy.manage"] })).toBe(true);
  });
  it("sends the server's filter and pagination parameters", () => {
    const params = new URLSearchParams(metadataParameters({ q: "AI", categoryId: "category", publicationStatus: "draft", accessLevel: "registered", processingStatus: "not_started", page: 2, pageSize: 10 }));
    expect(Object.fromEntries(params)).toEqual({ q: "AI", categoryId: "category", publicationStatus: "draft", accessLevel: "registered", processingStatus: "not_started", page: "2", pageSize: "10" });
  });
  it("maps all twelve metadata fields without any file or lifecycle fields", () => {
    expect(metadataPayload({ title: "Pedoman AI", description: "Ringkasan", category_id: "category", type: "pedoman", document_number: "12", document_year: 2026, issuing_institution: "Institusi", publication_date: "2026-10-31", effective_date: "2026-11-01", source_url: "https://example.org/regulasi", tags: ["AI"], access_level: "registered" })).toEqual({ title: "Pedoman AI", summary: "Ringkasan", categoryId: "category", type: "pedoman", regulationNumber: "12", regulationYear: 2026, issuingInstitution: "Institusi", publicationDate: "2026-10-31", effectiveDate: "2026-11-01", officialSourceUrl: "https://example.org/regulasi", tags: ["AI"], accessLevel: "registered" });
  });
});