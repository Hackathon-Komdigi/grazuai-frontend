import { GrazuApiError, grazuRequest, grazuResponse } from "./grazu-api";

export type EthicsRunStatus =
  "waiting_for_documents" | "queued" | "processing" | "completed" | "failed" | "cancelled";
export type EthicsFindingStatus =
  "documented_alignment" | "potential_concern" | "insufficient_evidence" | "skipped_disabled";

export interface EthicsEvidence {
  sourceType: "registration" | "attachment_markdown";
  sourceId: string;
  location: string;
  excerpt: string;
}
export interface EthicsScoring {
  rubricVersion: number;
  calculationMethod: string;
  criterionMinCoverage: number;
  overallMinCoverage: number;
  ratingLevels: {
    rating: number;
    description: string;
    requiresDeficiencyEvidence: boolean;
  }[];
  overallScore: number | null;
  measuredCriteriaAverage?: number | null;
  scoredCriteriaCount?: number;
  totalCriteriaCount?: number;
  missingCriterionIds?: string[];
  overallEvidenceCoverage: number | null;
  scoringStatus: string;
  classification: string;
  requiresHumanReview: boolean;
  criteria: {
    criterionId: string;
    name: string;
    score: number | null;
    evidenceCoverage: number | null;
    scoringStatus: string;
    indicators: {
      indicatorId: string;
      name: string;
      weight: number;
      active: boolean;
      rating: number | null;
      applicable: boolean | null;
      evidenceStatus: string;
      rationale: string;
      evidenceReferences: EthicsEvidence[];
      requiresHumanReview: boolean;
    }[];
  }[];
}
export interface EthicsCriterionResult {
  criterionId: string;
  criterionName?: string;
  status: EthicsFindingStatus;
  explanation: string;
  ethicalConcernIndicators: string[];
  evidence: EthicsEvidence[];
  documentedControls: string[];
  missingInformation: string[];
  recommendations: string[];
}
export interface EthicsRunSummary {
  id: string;
  status: EthicsRunStatus;
  stage: string;
  progressPercent: number;
  registrationRevision: number;
  configurationVersion?: string;
  modelConfigurationId?: string;
  modelRevision?: number;
  assignmentRevision?: number;
  schemaVersion?: string;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
  completedAt: string | null;
  criteriaCount?: number;
  concernsCount?: number;
  needsReviewCount?: number;
  requiresHumanReview?: boolean;
  executiveSummary?: string;
  rubricVersion?: number | null;
  overallScore?: number | null;
  evidenceCoverage?: number | null;
  scoreClassification?: string;
}
export interface EthicsRunDetail extends EthicsRunSummary {
  organizationId: string;
  assessmentLimitations?: string[];
  criteria: EthicsCriterionResult[];
  scoring?: EthicsScoring | null;
  structuredOutput: {
    schemaVersion: 1;
    summary: {
      executiveSummary: string;
      assessmentStatus: "preliminary";
      assessmentLimitations: string[];
    };
    overallRecommendations: string[];
    requiresHumanReview: true;
  } | null;
}

export interface EthicsOverviewItem {
  id: string;
  title: string;
  organizationId: string;
  organizationName: string;
  sector: string;
  canEdit: boolean;
  latest:
    | (Pick<
        EthicsRunSummary,
        | "id"
        | "status"
        | "stage"
        | "progressPercent"
        | "errorCode"
        | "errorMessage"
        | "createdAt"
        | "completedAt"
        | "criteriaCount"
        | "concernsCount"
        | "needsReviewCount"
        | "requiresHumanReview"
        | "executiveSummary"
      > & {
        overallScore: number | null;
        measuredCriteriaAverage?: number | null;
        measuredCriteriaCount?: number;
        evidenceCoverage: number | null;
        scoreClassification: string;
        scoringStatus?: string;
        scoreStatus?: "final" | "provisional" | "insufficient_evidence" | "invalid" | "";
        provisionalOverallScore?: number | null;
        finalOverallScore?: number | null;
        scoredCriteriaCount?: number;
        eligibleIndicatorCount?: number;
        missingIndicatorCount?: number;
        assessmentConfidence?: string | null;
        scoringMethodVersion?: string;
        scoringLimitations?: string[];
        criterionScores?: {
          criterionId: string;
          score: number | null;
          scoreStatus: string;
          evidenceCoverage: number | null;
          eligibleIndicatorCount: number;
          missingIndicatorCount: number;
        }[];
        rubricVersion?: number | null;
        missingEvidenceReasons?: string[];
      })
    | null;
  reportRunId: string;
}

export interface EthicsOverview {
  items: EthicsOverviewItem[];
  total: number;
  page: number;
  pageSize: number;
  statistics: {
    totalUseCases: number;
    completed: number;
    processing: number;
    needsReview: number;
    notAssessed: number;
    failed: number;
    concerns: number;
    criteriaWithFindings: number;
  };
  criteria: {
    criterionId: string;
    name: string;
    assessedUseCases: number;
    findingCount: number;
    potentialConcernCount: number;
    insufficientEvidenceCount: number;
    documentedSafeguardsCount: number;
    averageScore: number | null;
    averageProvisionalScore?: number | null;
    evidenceCoverage: number | null;
    eligibleCount: number;
    provisionalEligibleCount?: number;
    coverageCount: number;
  }[];
  scoreSummary: {
    averageScore: number | null;
    averageMeasuredCriteria?: number | null;
    measuredAssessmentCount?: number;
    averageProvisionalScore?: number | null;
    averageEvidenceCoverage: number | null;
    eligibleAssessmentCount: number;
    provisionalAssessmentCount?: number;
    finalAssessmentCount?: number;
    coverageAssessmentCount: number;
    incompleteAssessmentCount: number;
    criteriaNeedingAttention: number;
  };
  repeatedConcerns: { text: string; count: number }[];
  trend: { date: string; completed: number; findings: number; requiresReview: number; averageScore: number | null; scoredCount: number }[];
  comparisons: EthicsOverviewItem[];
  organizations: { id: string; name: string }[];
  sectors: string[];
}

export interface EthicsOverviewFilters {
  page?: number;
  pageSize?: number;
  product?: string;
  search?: string;
  organizationId?: string;
  sector?: string;
  status?: string;
}

export function getEthicsOverview(filters: EthicsOverviewFilters, signal?: AbortSignal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return grazuRequest<EthicsOverview>(
    `/assessments/ethics/overview${suffix}`,
    signal ? { signal } : {},
  );
}

export interface EthicsSyncJob {
  jobId: string;
  status: "queued" | "processing" | "completed" | "failed";
  stage:
    "preparing" | "inspecting" | "validating" | "scoring" | "refreshing" | "completed" | "failed";
  totalRecords: number;
  completedRecords: number;
  synchronizedRecords: number;
  requiresReassessmentRecords: number;
  failedRecords: number;
  errorMessage: string;
  lastSynchronizationAt: string | null;
  details: {
    useCaseId: string;
    productName: string;
    assessmentRunId: string;
    status: "requires_reassessment" | "failed";
    reason: string;
  }[];
}

export function startEthicsSync(idempotencyKey: string, organizationId?: string) {
  const suffix = organizationId ? `?organizationId=${encodeURIComponent(organizationId)}` : "";
  return grazuRequest<EthicsSyncJob>(`/assessments/ethics/sync${suffix}`, {
    method: "POST",
    headers: { "Idempotency-Key": idempotencyKey },
    body: "{}",
  });
}

export function getEthicsSyncJob(jobId: string, signal?: AbortSignal) {
  return grazuRequest<EthicsSyncJob>(
    `/assessments/ethics/sync/${encodeURIComponent(jobId)}`,
    signal ? { signal } : {},
  );
}

const path = (caseId: string) => `/use-cases/${encodeURIComponent(caseId)}/assessments/ethics`;
export function listEthicsRuns(caseId: string, signal?: AbortSignal) {
  return grazuRequest<{ runs: EthicsRunSummary[] }>(path(caseId), signal ? { signal } : {});
}
export function getEthicsRun(caseId: string, runId: string, signal?: AbortSignal) {
  return grazuRequest<EthicsRunDetail>(
    `${path(caseId)}/${encodeURIComponent(runId)}`,
    signal ? { signal } : {},
  );
}
export function queueEthicsRun(caseId: string) {
  return grazuRequest<{ id: string; status: EthicsRunStatus }>(path(caseId), {
    method: "POST",
    body: "{}",
  });
}
export function retryEthicsRun(caseId: string, runId: string) {
  return grazuRequest<{ id: string; status: EthicsRunStatus }>(
    `${path(caseId)}/${encodeURIComponent(runId)}/retry`,
    { method: "POST", body: "{}" },
  );
}
export async function downloadEthicsReport(caseId: string, runId: string) {
  const response = await grazuResponse(`${path(caseId)}/${encodeURIComponent(runId)}/report.pdf`);
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) {
    throw new GrazuApiError("Laporan PDF belum dapat dibuat.", 502);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-penilaian-etika-${runId}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

export const ethicsCriteria = [
  { id: "ethics_01", name: "Inklusivitas" },
  { id: "ethics_02", name: "Kemanusiaan" },
  { id: "ethics_03", name: "Keamanan" },
  { id: "ethics_04", name: "Aksesibilitas" },
  { id: "ethics_05", name: "Transparansi" },
  { id: "ethics_06", name: "Kredibilitas dan Akuntabilitas" },
  { id: "ethics_07", name: "Pelindungan Data Pribadi" },
  { id: "ethics_08", name: "Pembangunan dan Lingkungan Berkelanjutan" },
  { id: "ethics_09", name: "Kekayaan Intelektual" },
] as const;
const ethicsCriterionNames: Record<string, string> = Object.fromEntries(
  ethicsCriteria.map((item) => [item.id, item.name]),
);

export function ethicsDisplayText(value: string) {
  return value
    .replace(/\bethics_0[1-9]\b/g, (id) => ethicsCriterionNames[id] ?? id)
    .replace(/\bsementara\b/gi, "berbasis bukti");
}

export function ethicsFindingLabel(status: EthicsFindingStatus) {
  switch (status) {
    case "documented_alignment":
      return "Keselarasan terdokumentasi";
    case "potential_concern":
      return "Potensi masalah etika";
    case "insufficient_evidence":
      return "Bukti belum cukup";
    case "skipped_disabled":
      return "Tidak dinilai pada konfigurasi ini";
  }
}
export function ethicsFindingClass(status: EthicsFindingStatus) {
  return status === "potential_concern"
    ? "status-danger"
    : status === "insufficient_evidence"
      ? "status-warning"
      : "status-info";
}
export function ethicsRunLabel(status: EthicsRunStatus) {
  switch (status) {
    case "waiting_for_documents":
      return "Menunggu pemrosesan dokumen";
    case "queued":
      return "Menunggu penilaian";
    case "processing":
      return "Sedang diproses";
    case "completed":
      return "Selesai";
    case "failed":
      return "Gagal";
    case "cancelled":
      return "Dibatalkan";
  }
}
export function ethicsRunClass(status: EthicsRunStatus) {
  return status === "completed"
    ? "status-success"
    : status === "failed"
      ? "status-danger"
      : "status-info";
}
export function ethicsCounts(criteria: EthicsCriterionResult[]) {
  return {
    evaluated: criteria.filter((criterion) => criterion.status !== "skipped_disabled").length,
    concerns: criteria.reduce(
      (sum, criterion) => sum + criterion.ethicalConcernIndicators.length,
      0,
    ),
    needsReview: criteria.filter(
      (criterion) =>
        criterion.status === "potential_concern" || criterion.status === "insufficient_evidence",
    ).length,
  };
}
export function ethicsErrorMessage(code: string, detail: string) {
  const categories: Record<string, string> = {
    REGISTRATION_UNAVAILABLE: "Data registrasi tidak tersedia.",
    REGISTRATION_REVISION_CHANGED: "Data registrasi berubah.",
    MARKDOWN_FAILED: "Pemrosesan dokumen gagal.",
    MARKDOWN_MISMATCH: "Versi dokumen tidak sesuai.",
    MODULE_UNAVAILABLE: "Modul penilaian belum tersedia.",
    LEASE_EXPIRED: "Proses melampaui batas percobaan.",
    MODEL_UNAVAILABLE: "Model penilaian belum tersedia.",
    MODEL_TIMEOUT: "Model tidak merespons tepat waktu.",
    MODEL_AUTHENTICATION_FAILED: "Autentikasi model gagal.",
    MODEL_CONFIGURATION_REJECTED: "Konfigurasi model ditolak.",
    MODEL_RATE_LIMITED: "Batas permintaan model tercapai.",
    MODEL_OUTPUT_INCOMPLETE: "Jawaban model belum lengkap.",
    LLM_INVALID_JSON: "Jawaban model bukan JSON yang valid.",
    LLM_OUTPUT_TRUNCATED: "Jawaban model terpotong.",
    ASSESSMENT_SCHEMA_MISMATCH: "Struktur jawaban model tidak sesuai format penilaian.",
    ASSESSMENT_INDICATOR_MISSING: "Jawaban model belum memuat semua indikator.",
    INVALID_MODEL_OUTPUT: "Hasil model tidak memenuhi format penilaian.",
    SOURCE_UNAVAILABLE: "Data sumber belum dapat diverifikasi.",
    ORGANIZATION_MISMATCH: "Organisasi pada sumber tidak sesuai.",
    INPUT_TOO_LARGE: "Data penilaian melampaui batas pemrosesan.",
    PROCESSING_UNAVAILABLE: "Pemrosesan belum tersedia.",
  };
  return [categories[code] ?? "Penilaian gagal.", detail].filter(Boolean).join(" ");
}
export function ethicsStageLabel(stage: string) {
  switch (stage) {
    case "waiting":
      return "Menunggu dokumen";
    case "queued":
      return "Dalam antrean";
    case "preparing":
      return "Menyiapkan penilaian";
    case "evaluating":
      return "Memeriksa kriteria";
    case "completed":
      return "Selesai";
    case "failed":
      return "Gagal";
    default:
      return "Memproses penilaian";
  }
}
export function ethicsRequestError(error: unknown) {
  if (error instanceof GrazuApiError) {
    if (error.status === 401)
      return "Sesi Anda berakhir. Masuk kembali untuk melihat penilaian etika.";
    if (error.status === 403) return "Anda tidak memiliki izin untuk penilaian etika ini.";
    if (error.status === 404) return "Penilaian etika atau use case tidak ditemukan.";
    if (error.status === 409)
      return `Penilaian belum dapat dijalankan karena ada proses yang bertentangan. ${error.message}`;
    if (error.status === 503)
      return `Layanan penilaian etika belum dapat dijangkau. ${error.message}`;
    return `Permintaan penilaian gagal (HTTP ${error.status}). ${error.message}`;
  }
  return "Permintaan penilaian gagal. Periksa koneksi dan coba lagi.";
}
export function formatEthicsDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}

export function ethicsScoreHue(score: number) {
  const bounded = Math.max(0, Math.min(100, score));
  return Math.round(bounded <= 50 ? bounded * 0.8 : 40 + (bounded - 50) * 2.1);
}

export function formatEthicsScore(score: number | null | undefined) {
  return score === null || score === undefined
    ? "—"
    : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format(score);
}
