import { describe, expect, it, vi } from "vitest";
import { mergeProposalCandidates, type ProposalExtractionResult } from "@/lib/proposal-extraction";
import { uploadProposalForExtraction, getProposalExtraction } from "@/lib/proposal-extraction-api";
import type { RegistrationForm } from "@/lib/registration-form";

vi.mock("@/lib/grazu-api", () => ({ grazuRequest: vi.fn() }));
import { grazuRequest } from "@/lib/grazu-api";

describe("ekstraksi proposal", () => {
  it("mengirim berkas asli sebagai multipart dan membaca status dari API", async () => {
    const request = vi.mocked(grazuRequest);
    request.mockResolvedValueOnce({ id: "job-id", status: "queued", fileName: "proposal.txt", fileSize: 15 });
    const file = new File(["Isi proposal asli"], "proposal.txt", { type: "text/plain" });
    const job = await uploadProposalForExtraction(file);
    expect(job.id).toBe("job-id");
    expect(request).toHaveBeenCalledWith("/proposal-extractions", expect.objectContaining({ method: "POST", body: expect.any(FormData) }));
    const body = request.mock.calls[0]?.[1]?.body as FormData;
    expect((body.get("file") as File).name).toBe("proposal.txt");
    request.mockResolvedValueOnce({ id: "job-id", status: "completed", markdown: "# Isi proposal asli" });
    expect((await getProposalExtraction(job.id)).markdown).toBe("# Isi proposal asli");
  });

  it("tidak menimpa organisasi atau koreksi saat kandidat kelak tersedia", () => {
    const form = { org: "Organisasi Saya", name: "Koreksi Saya", targetUserCategories: [] } as unknown as RegistrationForm;
    const result: ProposalExtractionResult = { fields: { org: "Organisasi Lain", name: "Nama Proposal", targetUsers: "Mahasiswa" }, missingFields: [], warnings: [] };
    const merged = mergeProposalCandidates(form, result);
    expect(merged.org).toBe("Organisasi Saya");
    expect(merged.name).toBe("Koreksi Saya");
    expect(merged.targetUserCategories).toEqual(["Mahasiswa"]);
  });
});
