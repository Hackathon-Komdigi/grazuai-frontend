import { describe, expect, it } from "vitest";
import { buildUseCaseRegistrationPayload } from "@/lib/use-case-registration-payload";
import { emptyLLMConfiguration } from "@/lib/llm-config";
import { emptyDatasetSubmission } from "@/lib/datasets";
import type { RegistrationForm } from "@/lib/registration-form";
import type { RegionSelection } from "@/lib/regions";

const form = {
  name: "Asisten Qwen",
  description: "Layanan informasi",
  systemType: "Asisten percakapan",
  devStatus: "Uji coba",
  sector: "Pendidikan",
  priorityArea: "Pendidikan",
  province: "Indonesia - Nasional",
  city: "",
  targetUserCategories: ["Mahasiswa", "Tenaga Pendidik"],
  purpose: "Membantu pembelajaran",
  modelType: "Large language model",
  modelProvider: "Qwen",
  fineTuning: "Ya",
  processedDataCategories: ["Data Teks", "Data Dokumen"],
  personalData: "Tidak",
  sensitiveData: "Tidak",
  risk: "Rendah",
  impact: "Membantu pengguna",
  humanOversight: "Pemeriksaan manual",
  mitigation: "Pembatasan akses",
  securityPolicy: "Enkripsi",
} as RegistrationForm;
const region = { scope: "NATIONAL", provinceCode: "NATIONAL", cityCode: "" } as RegionSelection;

describe("payload registrasi use case", () => {
  it("menyimpan semua langkah, kategori array, dataset, dan konfigurasi tanpa kredensial pada data umum", () => {
    const llm = emptyLLMConfiguration();
    llm.accessMethod = "endpoint";
    llm.authorization.coordinatorName = "Budi";
    llm.authorization.coordinatorEmail = "budi@organisasi.id";
    const payload = buildUseCaseRegistrationPayload("org-id", form, region, {
      method: "upload", analysisStatus: "not_started", uploadedFiles: [{ id: "file-id", name: "dataset.csv", size: 10 }],
    }, llm, "rahasia-api");
    expect(payload.data.targetUserCategories).toEqual(["Mahasiswa", "Tenaga Pendidik"]);
    expect(payload.data.processedDataCategories).toEqual(["Data Teks", "Data Dokumen"]);
    expect(payload.data).toMatchObject({
      purpose: "Membantu pembelajaran", risk: "Rendah",
      humanOversight: "Pemeriksaan manual", technicalCoordinatorName: "Budi",
      technicalCoordinatorEmail: "budi@organisasi.id", regionScope: "NATIONAL",
    });
    expect(payload.dataset).toEqual({ method: "upload", attachmentIds: ["file-id"] });
    expect(payload.llmConfiguration?.credential).toBe("rahasia-api");
    expect(JSON.stringify(payload.data)).not.toContain("rahasia-api");
  });

  it("mengabaikan dataset tersembunyi saat fine-tuning Tidak", () => {
    const payload = buildUseCaseRegistrationPayload("org-id", { ...form, fineTuning: "Tidak", modelType: "Computer vision" }, region, {
      method: "huggingface", huggingFaceUrl: "https://huggingface.co/datasets/acme/old", analysisStatus: "not_started",
    }, emptyLLMConfiguration(), "");
    expect(payload.dataset).toBeUndefined();
    expect(payload.llmConfiguration).toBeUndefined();
  });
});
