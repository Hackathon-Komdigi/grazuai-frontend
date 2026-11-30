import { z } from "zod";
import { maxDocuments } from "./documents";

export type DatasetAnalysisStatus =
  "not_started" | "queued" | "processing" | "completed" | "failed";
export type DatasetSubmission = {
  method: "huggingface" | "upload" | null;
  huggingFaceUrl?: string;
  files?: File[];
  uploadedFiles?: { id: string; name: string; size: number }[];
  analysisStatus: DatasetAnalysisStatus;
};
export type FineTuningSelection = "" | "Ya" | "Tidak";
export const maxDatasetFiles = maxDocuments;
export const maxDatasetFileBytes = 50 * 1024 * 1024;
export const recommendedDatasetChunkBytes = 20 * 1024 * 1024;
export const datasetFormats = ["csv", "json", "jsonl", "parquet"] as const;
export const datasetStatusLabels: Record<DatasetAnalysisStatus, string> = {
  not_started: "Belum dianalisis",
  queued: "Dalam antrean",
  processing: "Sedang dianalisis",
  completed: "Selesai",
  failed: "Gagal",
};
export const emptyDatasetSubmission = (): DatasetSubmission => ({
  method: null,
  analysisStatus: "not_started",
});

/** File objects serialize to {}, so compare retained browser objects directly. */
export function sameDatasetSubmission(a: DatasetSubmission, b: DatasetSubmission): boolean {
  return (
    a.method === b.method &&
    a.huggingFaceUrl === b.huggingFaceUrl &&
    a.analysisStatus === b.analysisStatus &&
    (a.files?.length ?? 0) === (b.files?.length ?? 0) &&
    (a.files ?? []).every((file, index) => file === b.files?.[index]) &&
    JSON.stringify(a.uploadedFiles ?? []) === JSON.stringify(b.uploadedFiles ?? [])
  );
}

export const huggingFaceDatasetUrlSchema = z
  .string()
  .trim()
  .max(2048)
  .url()
  .refine((value) => {
    try {
      const url = new URL(value);
      return (
        url.protocol === "https:" &&
        url.hostname === "huggingface.co" &&
        !url.port &&
        !url.username &&
        !url.password &&
        !url.search &&
        !url.hash &&
        /^https:\/\/huggingface\.co\/datasets\/[a-zA-Z0-9][a-zA-Z0-9_-]*\/[a-zA-Z0-9][a-zA-Z0-9._-]*\/?$/.test(
          value,
        )
      );
    } catch {
      return false;
    }
  }, "Gunakan URL repositori dataset Hugging Face yang valid.");

export function validateDatasetFile(file: Pick<File, "name" | "size">): string | null {
  const extension = file.name.split(".").pop()?.toLowerCase();
  if (!datasetFormats.some((format) => format === extension))
    return "Format tidak didukung. Gunakan CSV, JSON, JSONL, atau Parquet.";
  if (!Number.isFinite(file.size) || file.size <= 0) return "File kosong tidak dapat ditambahkan.";
  if (file.size > maxDatasetFileBytes) return "Ukuran file melebihi batas maksimal 50 MB.";
  return null;
}

export function validateDatasetSubmission(
  selection: FineTuningSelection,
  submission: DatasetSubmission,
): string | null {
  if (selection === "Tidak") return null;
  if (selection !== "Ya") return "Pilih apakah model AI dilakukan fine-tuning.";
  if (submission.method === "huggingface") {
    return huggingFaceDatasetUrlSchema.safeParse(submission.huggingFaceUrl ?? "").success
      ? null
      : "Gunakan URL repositori dataset Hugging Face yang valid.";
  }
  if (submission.method === "upload") {
    const files = submission.files ?? [];
    const uploaded = submission.uploadedFiles ?? [];
    if (!files.length && !uploaded.length) return "Pilih minimal satu file dataset.";
    if (files.length + uploaded.length > maxDatasetFiles)
      return `Maksimal ${maxDatasetFiles} file dataset per pengajuan.`;
    for (const file of files) {
      const error = validateDatasetFile(file);
      if (error) return error;
    }
    return null;
  }
  return "Pilih metode pengiriman dataset.";
}

// Temporary browser-session integration boundary, never serialized or remotely uploaded.
// Future service: secure repository retrieval -> representative sampling -> dataset validation
// and safety scanning. Approved model/endpoint tests run separately; governance comparisons
// retrieve policy requirements server-side. Only actual results may change analysis statuses.
const registrations = new Map<
  string,
  { fineTuning: FineTuningSelection; dataset: DatasetSubmission }
>();
export function retainDatasetRegistration(
  productId: string,
  fineTuning: FineTuningSelection,
  dataset: DatasetSubmission,
) {
  const error = validateDatasetSubmission(fineTuning, dataset);
  if (error) throw new Error(error);
  const active: DatasetSubmission =
    dataset.method === "upload"
      ? { method: "upload", files: [...(dataset.files ?? [])], analysisStatus: "not_started" }
      : {
          method: "huggingface",
          huggingFaceUrl: dataset.huggingFaceUrl ?? "",
          analysisStatus: "not_started",
        };
  registrations.set(productId, {
    fineTuning,
    dataset: fineTuning === "Ya" ? active : emptyDatasetSubmission(),
  });
}
export const getDatasetRegistration = (productId: string) => registrations.get(productId);
