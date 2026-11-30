import { describe, expect, it } from "vitest";
import { chooseProposalOrganization } from "@/lib/proposal-organization-match";
import { proposalReviewNotes } from "@/lib/proposal-extraction";

const eligible = [
  { id: "org-a", name: "Qwen AI" },
  { id: "org-b", name: "SehatNusa" },
  { id: "org-c", name: "Organisasi Teknologi Digital" },
];

describe("pemilihan organisasi proposal", () => {
  it("memilih nama sama setelah normalisasi hukum, kapital, dan tanda baca", () => {
    expect(chooseProposalOrganization("PT. QWEN AI Indonesia", eligible).organization?.id).toBe("org-a");
  });
  it("menerima perbedaan ejaan kecil, tetapi tidak kecocokan lemah", () => {
    expect(chooseProposalOrganization("Qwen AII", eligible).organization?.id).toBe("org-a");
    expect(chooseProposalOrganization("Organisasi yang tidak terkait", eligible)).toMatchObject({ organization: eligible[0], reason: "fallback" });
  });
  it("memerlukan pilihan manual jika dua nama sama-sama mirip", () => {
    const similar = [{ id: "a", name: "Qwen AIA" }, { id: "b", name: "Qwen AIB" }];
    expect(chooseProposalOrganization("Qwen AIC", similar)).toMatchObject({ organization: null, reason: "ambiguous" });
  });
  it("mempertahankan pilihan manual yang sah dan menolak ID di luar daftar", () => {
    expect(chooseProposalOrganization("Qwen AI", eligible, "org-b")).toMatchObject({ organization: eligible[1], reason: "manual" });
    expect(chooseProposalOrganization("Qwen AI", eligible, "org-asing").organization?.id).toBe("org-a");
    expect(chooseProposalOrganization("Qwen AI", [])).toMatchObject({ organization: null, reason: "none" });
  });
  it("memecah catatan panjang tanpa membuang peringatan", () => {
    const notes = proposalReviewNotes(["Belum terisi: A, B, C, D, E.", "Organisasi dalam proposal berbeda."]);
    expect(notes.map((note) => note.title)).toEqual(["Organisasi", "Isian wajib", "Isian wajib"]);
    expect(notes.map((note) => note.full).join(" ")).toContain("E.");
  });
});
