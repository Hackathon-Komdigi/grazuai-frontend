import { beforeEach, describe, expect, it } from "vitest";
import {
  authorize,
  retrieveKnowledge,
  toCitation,
  validateCitations,
  answerWithSources,
} from "@/lib/regulatory-retrieval";
import { getRegulatoryDocuments, resetRegulatoryDocuments } from "@/lib/regulations";
import { guestAnswer, respond } from "@/lib/assistant";
beforeEach(resetRegulatoryDocuments);
const query = "prompt injection";
const doc = (id: string) => {
  const d = getRegulatoryDocuments().find((x) => x.id === id);
  if (!d) throw new Error(`Missing ${id}`);
  return d;
};
describe("regulatory retrieval", () => {
  it("public chat ignores privileged role and excludes registered sources", () => {
    expect(
      retrieveKnowledge({ query, consumer: "public_chat", role: "superadmin" }).results,
    ).toEqual([]);
    expect(guestAnswer(query).citations).toEqual([]);
  });
  it("registered assistant retrieves REG-007; unknown roles fall back to public", () => {
    for (const role of ["client", "admin", "superadmin"])
      expect(respond(query, { findings: [], role }).citations.map((c) => c.revisionId)).toEqual([
        "REG-007-v1",
      ]);
    expect(respond(query, { findings: [] }).citations).toEqual([]);
  });
  it("service policies differ from viewer disclosure for all assessments", () => {
    for (const consumer of [
      "risk_assessment",
      "ethics_assessment",
      "compliance_assessment",
    ] as const) {
      const a = authorize({ query, consumer, role: "guest" });
      expect(a.corpusAccessLevels).toEqual(["public", "registered", "internal"]);
      expect(a.principal.id).toBe(`svc-${consumer.replaceAll("_", "-")}`);
      expect(a.displayAccessLevels).toEqual(["public"]);
    }
  });
  it("internal sources and notes are never disclosed to guests", () => {
    const privateDoc = {
      ...doc("REG-007"),
      accessLevel: "internal" as const,
      internalNotes: "SECRET_NOTE",
    };
    const res = retrieveKnowledge({ query, consumer: "risk_assessment", role: "guest" }, [
      privateDoc,
    ]);
    expect(res.results).toEqual([]);
    expect(res.withheldCount).toBe(1);
    const privileged = retrieveKnowledge(
      { query, consumer: "risk_assessment", role: "superadmin" },
      [privateDoc],
    );
    expect(privileged.results[0]?.documentId).toBe("REG-007");
    expect(JSON.stringify(privileged)).not.toContain("SECRET_NOTE");
  });
  it("withheld sources do not consume the visible result limit", () => {
    const res = retrieveKnowledge(
      {
        query: "prompt injection data pribadi",
        consumer: "risk_assessment",
        role: "guest",
        limit: 1,
      },
      [{ ...doc("REG-007"), accessLevel: "internal" }, doc("REG-001")],
    );
    expect(res.results.map((r) => r.documentId)).toEqual(["REG-001"]);
  });
  it("excludes draft, review, archived and unindexed documents", () => {
    for (const publicationStatus of ["draft", "needs_review", "archived"] as const)
      expect(
        retrieveKnowledge({ query, consumer: "authenticated_chat", role: "client" }, [
          { ...doc("REG-007"), publicationStatus },
        ]).results,
      ).toEqual([]);
    expect(
      retrieveKnowledge({ query, consumer: "authenticated_chat", role: "client" }, [
        { ...doc("REG-007"), indexingStatus: "not_indexed" },
      ]).results,
    ).toEqual([]);
  });
  it("matching is deterministic with real ids, indexed revisions and no similarity score", () => {
    const request = { query: "data pribadi", consumer: "public_chat" as const, role: "guest" };
    const response = retrieveKnowledge(request);
    expect(response).toEqual(retrieveKnowledge(request));
    expect(response.results[0]?.documentId).toBe("REG-001");
    expect(response.results[0]?.revisionId).toBe("REG-001-v1");
    expect(response.results[0]?.pageNumber).toBeGreaterThan(0);
    expect(response.results[0]).not.toHaveProperty("score");
  });
  it("no relevant document means no fabricated citation", () => {
    expect(
      answerWithSources({ query: "astronomi galaksi", consumer: "public_chat", role: "guest" })
        .citations,
    ).toEqual([]);
  });
  it("rejects missing, archived, changed revision, and inaccessible citations", () => {
    const result = retrieveKnowledge({ query, consumer: "authenticated_chat", role: "client" })
      .results[0];
    if (!result) throw new Error("Expected REG-007");
    const c = toCitation(result);
    expect(validateCitations([c], ["public", "registered"]).valid).toHaveLength(1);
    for (const documents of [
      [],
      [{ ...doc("REG-007"), publicationStatus: "archived" as const }],
      [{ ...doc("REG-007"), indexedRevisionId: "REG-007-v2" }],
    ])
      expect(validateCitations([c], ["registered"], documents).valid).toEqual([]);
    expect(validateCitations([c], ["public"]).valid).toEqual([]);
  });
  it("rejects invented titles, source links, pages, and versions", () => {
    const result = retrieveKnowledge({ query, consumer: "authenticated_chat", role: "client" })
      .results[0];
    if (!result) throw new Error("Expected REG-007");
    const c = toCitation(result);
    for (const fake of [
      { ...c, title: "Invented" },
      { ...c, href: "https://example.com" },
      { ...c, version: 9 },
      { ...c, reference: "Hal. 999" },
    ])
      expect(validateCitations([fake], ["registered"]).valid).toEqual([]);
  });
});
