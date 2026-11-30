import { beforeEach, describe, expect, it } from "vitest";
import {
  getRegulationHistory,
  getRegulationRevisions,
  getRegulatoryDocuments,
  regulationActions,
  resetRegulatoryDocuments,
} from "@/lib/regulations";

const doc = (id: string) => getRegulatoryDocuments().find((d) => d.id === id)!;

describe("regulation publication workflow", () => {
  beforeEach(() => resetRegulatoryDocuments());

  it("moves Draft → Perlu Ditinjau → Terbit → Diarsipkan → restored, recording history", () => {
    const before = getRegulationHistory("REG-004").length;
    regulationActions.transition("REG-004", "submit", "admin");
    expect(doc("REG-004").publicationStatus).toBe("needs_review");
    regulationActions.transition("REG-004", "approve", "superadmin");
    expect(doc("REG-004").publicationStatus).toBe("published");
    regulationActions.transition("REG-004", "archive", "superadmin", "Tidak berlaku");
    expect(doc("REG-004").publicationStatus).toBe("archived");
    regulationActions.transition("REG-004", "restore", "superadmin", "Berlaku kembali");
    expect(doc("REG-004").publicationStatus).not.toBe("archived");
    expect(getRegulationHistory("REG-004").length).toBe(before + 4);
  });

  it("requires a note when returning a submission for changes", () => {
    expect(() => regulationActions.transition("REG-003", "return", "superadmin", " ")).toThrow(
      "Catatan peninjauan wajib diisi.",
    );
    regulationActions.transition("REG-003", "return", "superadmin", "Lengkapi nomor dokumen");
    expect(doc("REG-003").publicationStatus).toBe("draft");
  });

  it("does not let organization users or operators approve", () => {
    expect(() => regulationActions.transition("REG-003", "approve", "client")).toThrow();
    expect(() => regulationActions.transition("REG-003", "approve", "admin")).toThrow();
    expect(doc("REG-003").publicationStatus).toBe("needs_review");
  });

  it("file replacement keeps the id, adds a revision and marks indexing outdated", () => {
    const cur = doc("REG-001");
    regulationActions.update("REG-001", cur, "superadmin", {
      file: { name: "uu-27-2022-v2.pdf", size: 1000, type: "application/pdf" },
      changeNote: "Teks resmi terbaru",
    });
    const next = doc("REG-001");
    expect(next.version).toBe(2);
    expect(next.indexingStatus).toBe("outdated");
    expect(next.indexedRevisionId).toBe("REG-001-v1");
    expect(getRegulationRevisions("REG-001").map((r) => r.version)).toEqual([2, 1]);
  });
});
