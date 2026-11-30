import { describe, expect, it, vi } from "vitest";
import { mapProposalCandidate, mergeProposalCandidates, proposalProcessingSteps } from "@/lib/proposal-extraction";
import type { ProposalAnalysisResult } from "@/lib/proposal-analysis-api";
import type { RegistrationForm } from "@/lib/registration-form";

vi.mock("@/lib/grazu-api", () => ({ grazuRequest: vi.fn() }));
import { grazuRequest } from "@/lib/grazu-api";
import { startProposalAnalysis, getProposalAnalysisResult } from "@/lib/proposal-analysis-api";
import { promoteProposalAttachment } from "@/lib/use-case-organizations-api";

describe("analisis proposal", () => {
  it("memakai job backend dan lima tahap nyata", async () => {
    const request = vi.mocked(grazuRequest);
    request.mockResolvedValueOnce({ jobId: "job-1", status: "queued" });
    await startProposalAnalysis("proposal-1", "org-izin");
    expect(request).toHaveBeenCalledWith("/use-cases/proposal-analysis", expect.objectContaining({ method: "POST", body: JSON.stringify({ proposalId: "proposal-1", organizationContextId: "org-izin" }) }));
    request.mockResolvedValueOnce({ jobId: "job-1", result: { candidates: [] } });
    await getProposalAnalysisResult("job-1");
    expect(request).toHaveBeenCalledWith("/use-cases/proposal-analysis/job-1/result", {});
    expect(proposalProcessingSteps.map((step) => step.label)).toEqual([
      "Membaca dokumen", "Mengidentifikasi informasi produk", "Memetakan informasi pemanfaatan",
      "Mengidentifikasi teknologi dan data", "Menyiapkan hasil ekstraksi",
    ]);
  });
  it("memetakan hasil tanpa organisasi buatan atau persetujuan otomatis", () => {
    const analysis: ProposalAnalysisResult = {
      schemaVersion: "use-case-registration-v1", warnings: [], ambiguousValues: [],
      candidates: [{
        proposedOrganizationName: "Organisasi Lain",
        data: {
          name: "Asisten Kesehatan", description: "Membantu pasien", systemType: "Asisten percakapan",
          devStatus: "Uji coba", regionScope: "NATIONAL", provinceCode: "NATIONAL",
          targetUserCategories: ["Masyarakat Umum", "Tenaga Kesehatan"], processedDataCategories: ["Data Teks"],
          modelType: "Large language model", fineTuning: "Tidak", technicalCoordinatorName: "Ayu",
        },
        llmConfiguration: { accessMethod: "endpoint", endpoint: { modelId: "model-x" } },
        missingRequiredFields: ["risk"],
      }],
    };
    const mapped = mapProposalCandidate(analysis.candidates[0]!, analysis, "Qwen AI");
    expect(mapped.extraction.fields.name).toBe("Asisten Kesehatan");
    expect(mapped.extraction.fields.targetUserCategories).toEqual(["Masyarakat Umum", "Tenaga Kesehatan"]);
    expect(mapped.region.scope).toBe("NATIONAL");
    expect(mapped.llm.endpoint.modelId).toBe("model-x");
    expect(mapped.llm.endpoint.url).toBe("");
    expect(mapped.llm.authorization.confirmed).toBe(false);
    expect(mapped.extraction.fields.org).toBeUndefined();
    expect(mapped.extraction.warnings.join(" ")).toContain("Organisasi Lain");
    expect(mapped.extraction.warnings.join(" ")).toContain("Deklarasi awal tingkat risiko");
    const corrected = { org: "Qwen AI", name: "Nama Koreksi" } as RegistrationForm;
    expect(mergeProposalCandidates(corrected, mapped.extraction).name).toBe("Nama Koreksi");
  });
  it("mempromosikan proposal ke lampiran use case setelah pengajuan dimulai", async () => {
    const request = vi.mocked(grazuRequest);
    request.mockResolvedValueOnce({ id: "lampiran-1" });
    await promoteProposalAttachment("usecase-1", "proposal-1");
    expect(request).toHaveBeenCalledWith("/use-cases/usecase-1/attachments/from-proposal", {
      method: "POST",
      body: JSON.stringify({ proposalId: "proposal-1" }),
    });
  });
});
