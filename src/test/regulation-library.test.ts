import { describe, expect, it } from "vitest";
import { libraryDocumentsFor, type RegulatoryDocument } from "@/lib/regulations";

const base: RegulatoryDocument = {
  id: "X",
  title: "T",
  description: "D",
  categoryId: "uu",
  publicationStatus: "published",
  accessLevel: "public",
  indexingStatus: "not_indexed" as RegulatoryDocument["indexingStatus"],
  version: 1,
  createdAt: "2026-01-01",
  updatedAt: "2026-01-01",
  internalNotes: "RAHASIA",
};
const ids = (docs: RegulatoryDocument[], v: "guest" | "client" | "superadmin") =>
  libraryDocumentsFor(docs, v).map((d) => d.id);

describe("public regulatory library", () => {
  const docs: RegulatoryDocument[] = [
    { ...base, id: "pub" },
    { ...base, id: "reg", accessLevel: "registered" },
    { ...base, id: "int", accessLevel: "internal" },
    { ...base, id: "draft", publicationStatus: "draft" },
    { ...base, id: "arch", publicationStatus: "archived" },
  ];
  it("guest sees public only", () => expect(ids(docs, "guest")).toEqual(["pub"]));
  it("client sees public and registered", () =>
    expect(ids(docs, "client")).toEqual(["pub", "reg"]));
  it("superadmin sees internal but never draft/archived", () =>
    expect(ids(docs, "superadmin")).toEqual(["pub", "reg", "int"]));
  it("never exposes internal notes", () =>
    expect(JSON.stringify(libraryDocumentsFor(docs, "superadmin"))).not.toContain("RAHASIA"));
});
