import { beforeEach, describe, expect, it } from "vitest";
import {
  buildPlaceholderPdf,
  createPolicyDocument,
  getPolicyFileBlob,
  listPolicyDocuments,
  resetPolicyMock,
} from "@/lib/policy-api";

const decode = (bytes: Uint8Array) => String.fromCharCode(...bytes);

describe("policy document PDF preview", () => {
  beforeEach(() => resetPolicyMock());

  it("serves a placeholder PDF for documents without an uploaded file", async () => {
    const { data } = await listPolicyDocuments({ pageSize: 1 });
    const file = getPolicyFileBlob(data[0]!);
    expect(file.mime_type).toBe("application/pdf");
    expect(file.is_placeholder).toBe(true);
    const text = decode(buildPlaceholderPdf(data[0]!));
    expect(text.startsWith("%PDF-1.4")).toBe(true);
    expect(text.trimEnd().endsWith("%%EOF")).toBe(true);
  });

  it("previews the uploaded PDF itself once a file is uploaded", async () => {
    const blob = new Blob(["%PDF-1.4 uploaded"], { type: "application/pdf" });
    const created = await createPolicyDocument(
      {
        title: "Pedoman Uji Pratinjau",
        description: "",
        category_id: "cat-1",
        access_level: "public",
        document_number: null,
        document_year: null,
        issuing_institution: null,
        publication_date: null,
        effective_date: null,
        source_url: null,
      },
      { name: "pedoman.pdf", size: blob.size, blob },
    );
    const file = getPolicyFileBlob(created);
    expect(file.is_placeholder).toBe(false);
    expect(file.filename).toBe("pedoman.pdf");
    expect(file.blob).toBe(blob);
  });
});
