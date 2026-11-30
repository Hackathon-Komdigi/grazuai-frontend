import { resolveOrganization } from "./admin-orgs";
import { normalizeUseCaseSelections } from "./use-case-selections";
import { normalizeSupportingRepository } from "./supporting-repository";
import { riskLevels, sectors, type UseCase } from "./use-cases";
import {
  validateDatasetSubmission,
  type DatasetSubmission,
  type FineTuningSelection,
} from "./datasets";
import { validateRegion, type RegionSelection } from "./regions";
import {
  emptyLLMConfiguration,
  validateLLMConfiguration,
  type LLMConfiguration,
} from "./llm-config";

export type RegistrationForm = Omit<
  UseCase,
  | "id"
  | "status"
  | "registrationStatus"
  | "date"
  | "dataSource"
  | "updatedAt"
  | "revision"
  | "reviewNote"
  | "lastReview"
  | "awaitingReview"
  | "revisions"
> & { fineTuning: FineTuningSelection };
export type RegistrationField = {
  key: keyof RegistrationForm;
  label: string;
  type?: "text" | "area" | "select" | "region";
  options?: readonly string[];
  optional?: boolean;
};

export const registrationSteps: { title: string; fields: RegistrationField[] }[] = [
  {
    title: "Informasi Produk",
    fields: [
      { key: "name", label: "Nama produk AI" },
      { key: "org", label: "Nama organisasi" },
      { key: "description", label: "Deskripsi singkat", type: "area" },
      {
        key: "systemType",
        label: "Jenis sistem AI",
        type: "select",
        options: [
          "Asisten percakapan",
          "Sistem pendukung keputusan",
          "Sistem rekomendasi",
          "Analisis citra",
          "Otomasi proses",
          "Lainnya",
        ],
      },
      {
        key: "devStatus",
        label: "Status pengembangan",
        type: "select",
        options: ["Perencanaan", "Pengembangan", "Uji coba", "Produksi"],
      },
    ],
  },
  {
    title: "Informasi Pemanfaatan",
    fields: [
      {
        key: "sector",
        label: "Sektor pemanfaatan",
        type: "select",
        options: [...sectors, "Lainnya"],
      },
      {
        key: "priorityArea",
        label: "Bidang prioritas AI",
        type: "select",
        options: [
          "Layanan publik",
          "Kesehatan",
          "Pendidikan",
          "Ketahanan pangan",
          "Keamanan finansial",
          "Mobilitas",
          "Reformasi birokrasi",
          "Lainnya",
        ],
      },
      { key: "province", label: "Provinsi", type: "region" },
      { key: "city", label: "Kabupaten/Kota", type: "region" },
      { key: "targetUsers", label: "Target pengguna" },
      { key: "purpose", label: "Tujuan dan manfaat sistem", type: "area" },
    ],
  },
  {
    title: "Teknologi & Data",
    fields: [
      {
        key: "modelType",
        label: "Jenis model AI",
        type: "select",
        options: [
          "Large language model",
          "Computer vision",
          "Machine learning terawasi",
          "Model deret waktu",
          "Lainnya",
        ],
      },
      { key: "modelProvider", label: "Penyedia model" },
      { key: "supportingRepositoryUrl", label: "Repositori Pendukung", optional: true },
      {
        key: "fineTuning",
        label: "Apakah model AI dilakukan fine-tuning?",
        type: "select",
        options: ["Ya", "Tidak"],
      },
      { key: "dataTypes", label: "Jenis data yang diproses" },
      {
        key: "personalData",
        label: "Apakah memproses data pribadi?",
        type: "select",
        options: ["Ya", "Tidak"],
      },
      {
        key: "sensitiveData",
        label: "Apakah menggunakan data sensitif?",
        type: "select",
        options: ["Ya", "Tidak"],
      },
    ],
  },
  {
    title: "Risiko & Tata Kelola",
    fields: [
      { key: "risk", label: "Deklarasi awal tingkat risiko", type: "select", options: riskLevels },
      { key: "impact", label: "Potensi dampak terhadap pengguna", type: "area" },
      { key: "humanOversight", label: "Mekanisme pengawasan manusia", type: "area" },
      { key: "mitigation", label: "Penjelasan mitigasi risiko", type: "area" },
      { key: "securityPolicy", label: "Kebijakan keamanan dan privasi", type: "area" },
    ],
  },
];

export function registrationStepIssues(
  form: RegistrationForm,
  region: RegionSelection,
  dataset: DatasetSubmission,
  step: number,
  llm: LLMConfiguration = emptyLLMConfiguration(),
): string[] {
  const group = registrationSteps[step];
  if (!group) return [];
  const issues = group.fields
    .filter(
      (field) =>
        field.type !== "region" &&
        ((!field.optional &&
          (field.key === "targetUsers"
            ? normalizeUseCaseSelections(form.targetUserCategories, form.targetUsers).length === 0
            : field.key === "dataTypes"
              ? normalizeUseCaseSelections(form.processedDataCategories, form.dataTypes).length ===
                0
              : !String(form[field.key] ?? "").trim())) ||
          (field.key === "supportingRepositoryUrl" &&
            Boolean(String(form.supportingRepositoryUrl ?? "").trim()) &&
            !normalizeSupportingRepository(form.supportingRepositoryUrl ?? "")) ||
          (field.options && !field.options.includes(String(form[field.key])))),
    )
    .map((field) => String(field.key));
  if (
    step === 0 &&
    !issues.includes("org") &&
    !resolveOrganization({ org: String(form.org ?? "") })
  )
    issues.push("org");
  if (step === 1) {
    const errors = validateRegion(region);
    if (errors.province) issues.push("province");
    if (errors.city) issues.push("city");
  }
  if (step === 2 && validateDatasetSubmission(form.fineTuning, dataset)) issues.push("dataset");
  if (step === 2 && Object.keys(validateLLMConfiguration(form.modelType, llm)).length)
    issues.push("llm");
  return issues;
}
