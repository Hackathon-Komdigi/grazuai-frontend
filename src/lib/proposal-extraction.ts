import type { RegistrationForm } from "./registration-form";
import { registrationSteps } from "./registration-form";
import { emptyDatasetSubmission, type DatasetSubmission } from "./datasets";
import { emptyLLMConfiguration, type LLMConfiguration } from "./llm-config";
import {
  emptyRegion,
  globalRegion,
  nationalRegion,
  normalizeRegion,
  selectProvince,
  getRegencies,
  type RegionSelection,
} from "./regions";
import { normalizeUseCaseSelections } from "./use-case-selections";
import type { ProposalAnalysisResult, ProposalCandidate, ProposalAnalysisStage } from "./proposal-analysis-api";

export type ProposalExtractionResult = {
  fields: Partial<RegistrationForm>;
  missingFields: string[];
  warnings: string[];
  proposedOrganizationName?: string | null;
};
export function proposalReviewNotes(warnings: string[], proposedOrganizationName?: string | null, selectedOrganizationName?: string | null) {
  const unique = [...new Set(warnings.map((warning) => warning.trim()).filter(Boolean))]
    .filter((warning) => !warning.startsWith("Organisasi dalam proposal") && !warning.startsWith("Pilih organisasi yang dapat Anda wakili"));
  if (proposedOrganizationName && selectedOrganizationName && proposedOrganizationName.trim().toLocaleLowerCase("id") !== selectedOrganizationName.trim().toLocaleLowerCase("id"))
    unique.unshift(`Organisasi dalam proposal (${proposedOrganizationName}) berbeda dari organisasi terpilih (${selectedOrganizationName}). Periksa sebelum mengajukan.`);
  else if (!selectedOrganizationName)
    unique.unshift("Organisasi belum dipilih. Pilih organisasi aktif yang dapat Anda wakili melalui tombol Ubah.");
  const expanded = unique.flatMap((warning) => {
    if (!warning.startsWith("Belum terisi: ")) return [warning];
    const fields = warning.slice("Belum terisi: ".length).replace(/\.$/, "").split(", ").filter(Boolean);
    const groups: string[] = [];
    for (let i = 0; i < fields.length; i += 4) groups.push(`Belum terisi: ${fields.slice(i, i + 4).join(", ")}.`);
    return groups;
  });
  const priority: Record<string, number> = { Organisasi: 0, "Isian wajib": 1, Risiko: 2, "Model AI": 3, "Perlu diperiksa": 4 };
  return expanded.map((full) => {
    const title = full.startsWith("Organisasi") ? "Organisasi"
      : full.startsWith("Belum terisi:") ? "Isian wajib"
      : full.toLocaleLowerCase("id").includes("risiko") ? "Risiko"
      : full.toLocaleLowerCase("id").includes("model") ? "Model AI"
      : "Perlu diperiksa";
    const detail = full.startsWith("Belum terisi: ") ? full.slice("Belum terisi: ".length) : full;
    return { title, message: detail.length > 170 ? `${detail.slice(0, 167).trimEnd()}…` : detail, full: detail };
  }).sort((a, b) => priority[a.title]! - priority[b.title]!);
}
export const proposalProcessingSteps: { code: ProposalAnalysisStage; label: string }[] = [
  { code: "membaca_dokumen", label: "Membaca dokumen" },
  { code: "mengidentifikasi_produk", label: "Mengidentifikasi informasi produk" },
  { code: "memetakan_pemanfaatan", label: "Memetakan informasi pemanfaatan" },
  { code: "mengidentifikasi_teknologi_data", label: "Mengidentifikasi teknologi dan data" },
  { code: "menyiapkan_hasil", label: "Menyiapkan hasil ekstraksi" },
];
const labels = Object.fromEntries(registrationSteps.flatMap((step) => step.fields.map((field) => [field.key, field.label])));
const additionalLabels: Record<string, string> = {
  "dataset.method": "Sumber dataset fine-tuning",
  "dataset.huggingFaceUrl": "URL dataset Hugging Face",
  llmConfiguration: "Konfigurasi Model LLM",
  regionScope: "Cakupan wilayah",
  provinceCode: "Kode provinsi",
  cityCode: "Kabupaten/Kota",
};
const formKeys = new Set([
  ...registrationSteps.flatMap((step) => step.fields.map((field) => String(field.key))),
  "targetUserCategories", "processedDataCategories",
]);
const text = (value: unknown) => typeof value === "string" ? value.trim() : "";
const categories = (value: unknown) => Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && !!item.trim()).map((item) => item.trim()) : [];

export function mapProposalCandidate(
  candidate: ProposalCandidate,
  analysis: ProposalAnalysisResult,
  selectedOrganizationName?: string | null,
  matchedOrganization = false,
): { extraction: ProposalExtractionResult; region: RegionSelection; dataset: DatasetSubmission; llm: LLMConfiguration } {
  const data = candidate.data ?? {};
  const fields: Partial<RegistrationForm> = {};
  for (const [key, value] of Object.entries(data)) {
    if (!formKeys.has(key) || key === "org" || key === "targetUsers" || key === "dataTypes") continue;
    if (key === "targetUserCategories" || key === "processedDataCategories") {
      const values = categories(value);
      if (values.length) Object.assign(fields, { [key]: values });
    } else if (typeof value === "string" && value.trim()) {
      Object.assign(fields, { [key]: value.trim() });
    }
  }
  const targetUsers = categories(data["targetUserCategories"]);
  const dataTypes = categories(data["processedDataCategories"]);
  if (targetUsers.length) fields.targetUsers = targetUsers.join(", ");
  if (dataTypes.length) fields.dataTypes = dataTypes.join(", ");
  const scope = text(data["regionScope"]);
  const provinceCode = text(data["provinceCode"]);
  const cityCode = text(data["cityCode"]);
  let region = emptyRegion;
  if (scope === "GLOBAL" && provinceCode === "GLOBAL") region = globalRegion;
  else if (scope === "NATIONAL" && provinceCode === "NATIONAL") region = nationalRegion;
  else if (scope === "REGIONAL" && provinceCode) {
    const selected = selectProvince(provinceCode);
    if (selected.provinceCode) {
      const city = getRegencies(provinceCode).find((item) => item.code === cityCode);
      region = { ...selected, cityCode: city?.code ?? null, cityName: city?.name ?? null };
    }
  }
  if (!region.provinceCode) region = normalizeRegion(text(data["province"]), text(data["city"])) ?? emptyRegion;
  if (region.provinceCode && !fields.province) fields.province = region.provinceName ?? "";
  if (region.cityCode && !fields.city) fields.city = region.cityName ?? "";
  const dataset = emptyDatasetSubmission();
  if (fields.fineTuning === "Ya" && candidate.dataset?.method === "huggingface") {
    dataset.method = "huggingface";
    dataset.huggingFaceUrl = text(candidate.dataset.huggingFaceUrl);
  } else if (fields.fineTuning === "Ya" && candidate.dataset?.method === "upload") dataset.method = "upload";
  const llm = emptyLLMConfiguration();
  if (fields.modelType === "Large language model" && candidate.llmConfiguration) {
    const config = candidate.llmConfiguration;
    if (["endpoint", "huggingface", "both"].includes(config.accessMethod ?? ""))
      llm.accessMethod = config.accessMethod as LLMConfiguration["accessMethod"];
    if (config.endpoint) {
      llm.endpoint.url = text(config.endpoint.url);
      llm.endpoint.modelId = text(config.endpoint.modelId);
      if (["openai", "hf_inference", "ollama", "custom"].includes(config.endpoint.apiFormat ?? ""))
        llm.endpoint.apiFormat = config.endpoint.apiFormat as typeof llm.endpoint.apiFormat;
    }
    if (config.huggingFace) {
      llm.huggingFace.repositoryUrl = text(config.huggingFace.repositoryUrl);
      llm.huggingFace.modelId = text(config.huggingFace.modelId);
    }
    llm.technicalNotes = text(config.technicalNotes);
  }
  llm.authorization.coordinatorName = text(data["technicalCoordinatorName"]);
  llm.authorization.coordinatorEmail = text(data["technicalCoordinatorEmail"]);
  llm.authorization.confirmed = false;
  const warnings = [...(analysis.warnings ?? []), ...(analysis.ambiguousValues ?? [])]
    .filter((warning) => !matchedOrganization || !warning.startsWith("Organisasi dalam proposal tidak sesuai dengan keanggotaan aktif Anda"));
  const proposedName = text(candidate.proposedOrganizationName);
  if (proposedName && selectedOrganizationName && proposedName.toLocaleLowerCase("id") !== selectedOrganizationName.toLocaleLowerCase("id"))
    warnings.push(`Organisasi dalam proposal (${proposedName}) berbeda dari organisasi terpilih (${selectedOrganizationName}). Periksa sebelum mengajukan.`);
  else if (proposedName && candidate.organizationMatch?.status === "manual_review")
    warnings.push("Organisasi dalam proposal perlu diperiksa terhadap organisasi yang dapat Anda wakili.");
  if (!selectedOrganizationName) warnings.push("Pilih organisasi yang dapat Anda wakili melalui tombol Ubah pada Informasi Produk.");
  const missingFields = candidate.missingRequiredFields ?? [];
  if (missingFields.length) warnings.push(`Belum terisi: ${missingFields.map((field) => labels[field] ?? additionalLabels[field] ?? field).join(", ")}.`);
  return { extraction: { fields, missingFields, warnings: [...new Set(warnings)], proposedOrganizationName: proposedName || null }, region, dataset, llm };
}

/** Preserve organization and user corrections; extracted candidates fill only empty fields. */
export function mergeProposalCandidates(form: RegistrationForm, result: ProposalExtractionResult): RegistrationForm {
  const next = { ...form };
  for (const [key, value] of Object.entries(result.fields)) {
    if (key === "org" || value === undefined || value === null) continue;
    const field = key as keyof RegistrationForm;
    if (!String(next[field] ?? "").trim()) Object.assign(next, { [field]: value });
    if (key === "targetUsers" && !next.targetUserCategories?.length)
      next.targetUserCategories = normalizeUseCaseSelections(undefined, next.targetUsers);
    if (key === "dataTypes" && !next.processedDataCategories?.length)
      next.processedDataCategories = normalizeUseCaseSelections(undefined, next.dataTypes);
  }
  return next;
}
