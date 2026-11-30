import { describe, expect, it } from "vitest";
import {
  emptyDatasetSubmission,
  getDatasetRegistration,
  huggingFaceDatasetUrlSchema,
  maxDatasetFiles,
  recommendedDatasetChunkBytes,
  retainDatasetRegistration,
  sameDatasetSubmission,
  validateDatasetFile,
  validateDatasetSubmission,
} from "@/lib/datasets";

const file = (name = "dataset.csv", size = 100) => new File(["a,b\n1,2"], name);
const sizedFile = (size: number) => ({ name: "dataset.csv", size });

describe("fine-tuning dataset rules", () => {
  it("detects replacement browser files even when their metadata and count match", () => {
    const first = new File(["one"], "dataset.csv", { lastModified: 1 });
    const replacement = new File(["two"], "dataset.csv", { lastModified: 1 });
    const original = {
      method: "upload" as const,
      files: [first],
      analysisStatus: "not_started" as const,
    };
    expect(sameDatasetSubmission(original, { ...original, files: [replacement] })).toBe(false);
    expect(sameDatasetSubmission(original, { ...original, files: [first] })).toBe(true);
    retainDatasetRegistration("UC-replacement", "Ya", { ...original, files: [replacement] });
    expect(getDatasetRegistration("UC-replacement")?.dataset.files?.[0]).toBe(replacement);
  });
  it("requires a fine-tuning selection", () => {
    expect(validateDatasetSubmission("", emptyDatasetSubmission())).not.toBeNull();
  });
  it("does not block Tidak even with invalid inactive dataset input", () => {
    expect(
      validateDatasetSubmission("Tidak", {
        method: "huggingface",
        huggingFaceUrl: "invalid",
        analysisStatus: "not_started",
      }),
    ).toBeNull();
  });
  it("requires a method and its input only for Ya", () => {
    expect(validateDatasetSubmission("Ya", emptyDatasetSubmission())).not.toBeNull();
    expect(
      validateDatasetSubmission("Ya", {
        method: "upload",
        files: [],
        analysisStatus: "not_started",
      }),
    ).not.toBeNull();
    expect(
      validateDatasetSubmission("Ya", {
        method: "upload",
        files: [file()],
        analysisStatus: "not_started",
      }),
    ).toBeNull();
  });
  it("accepts HTTPS Hugging Face dataset repositories", () => {
    for (const url of [
      "https://huggingface.co/datasets/username/dataset-name",
      "https://huggingface.co/datasets/user_name/data.v1/",
    ]) {
      expect(huggingFaceDatasetUrlSchema.safeParse(url).success).toBe(true);
    }
  });
  it("rejects non-repository, other-host, insecure, credential and query URLs", () => {
    for (const url of [
      "invalid",
      "http://huggingface.co/datasets/u/d",
      "https://example.com/datasets/u/d",
      "https://huggingface.co/models/u/d",
      "https://huggingface.co/datasets/u",
      "https://huggingface.co/datasets/u/d/tree/main",
      "https://huggingface.co.evil.test/datasets/u/d",
      "https://user:pass@huggingface.co/datasets/u/d",
      "https://huggingface.co/datasets/u/d?token=x",
      "https://huggingface.co/datasets/u/d#data",
      "https://huggingface.co/datasets/u/../d",
    ]) {
      expect(huggingFaceDatasetUrlSchema.safeParse(url).success).toBe(false);
    }
  });
  it("accepts exactly the four supported formats", () => {
    for (const extension of ["csv", "JSON", "jsonl", "parquet"])
      expect(validateDatasetFile({ name: `data.${extension}`, size: 100 })).toBeNull();
    expect(validateDatasetFile({ name: "data.pdf", size: 100 })).not.toBeNull();
  });
  it("enforces 50 MB per file including the exact boundary", () => {
    expect(validateDatasetFile(sizedFile(50 * 1024 * 1024))).toBeNull();
    expect(validateDatasetFile(sizedFile(50 * 1024 * 1024 + 1))).not.toBeNull();
    expect(validateDatasetFile(sizedFile(0))).not.toBeNull();
  });
  it("treats 20 MB as recommended, not the enforced limit", () => {
    expect(recommendedDatasetChunkBytes).toBe(20 * 1024 * 1024);
    expect(validateDatasetFile(sizedFile(21 * 1024 * 1024))).toBeNull();
  });
  it("limits the dataset batch to five files", () => {
    expect(maxDatasetFiles).toBe(5);
    expect(
      validateDatasetSubmission("Ya", {
        method: "upload",
        files: Array.from({ length: 5 }, () => file()),
        analysisStatus: "not_started",
      }),
    ).toBeNull();
    expect(
      validateDatasetSubmission("Ya", {
        method: "upload",
        files: Array.from({ length: 6 }, () => file()),
        analysisStatus: "not_started",
      }),
    ).not.toBeNull();
  });
  it("retains actual File objects temporarily by product ID with no fabricated analysis", () => {
    const selected = file();
    retainDatasetRegistration("UC-dataset-test", "Ya", {
      method: "upload",
      files: [selected],
      analysisStatus: "completed",
    });
    expect(getDatasetRegistration("UC-dataset-test")?.dataset.files?.[0]).toBe(selected);
    expect(getDatasetRegistration("UC-dataset-test")?.dataset.analysisStatus).toBe("not_started");
    expect(emptyDatasetSubmission().analysisStatus).toBe("not_started");
  });
  it("discards inactive dataset submission on Tidak registration", () => {
    retainDatasetRegistration("UC-no-dataset-test", "Tidak", {
      method: "upload",
      files: [file()],
      analysisStatus: "processing",
    });
    expect(getDatasetRegistration("UC-no-dataset-test")?.dataset).toEqual(emptyDatasetSubmission());
  });
});
