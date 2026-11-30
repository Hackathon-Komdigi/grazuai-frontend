import { GrazuApiError, grazuRequest, grazuResponse } from "./grazu-api";

export type RiskRunStatus = "pending" | "processing" | "completed" | "failed" | "cancelled";
export type RiskFindingStatus =
  "indikasi_risiko" | "tidak_ditemukan_indikasi" | "bukti_belum_cukup";
export type RiskOverallLevel = "low" | "medium" | "high" | "critical" | "undetermined";

export function riskOverallLevelLabel(level: RiskOverallLevel | null | undefined) {
  switch (level) {
    case "low":
      return "Rendah";
    case "medium":
      return "Sedang";
    case "high":
      return "Tinggi";
    case "critical":
      return "Kritis";
    default:
      return "Belum Dapat Ditentukan";
  }
}

export interface RiskEvidence {
  sourceType: "registration" | "attachment_markdown";
  sourceId: string;
  location: string;
  excerpt: string;
}
export interface RiskCriterionResult {
  criterionId: string;
  findingStatus: RiskFindingStatus;
  riskIndicator: string;
  explanation: string;
  evidence: RiskEvidence[];
  missingInformation: string[];
  mitigationObservations: string[];
  recommendations: string[];
  score?: { likelihood: number; impact: number; likelihoodRationale: string; impactRationale: string };
}
export interface RiskRunSummary {
  id: string;
  status: RiskRunStatus;
  stage: string;
  progressPercent: number;
  registrationRevision: number;
  configurationVersion: string;
  modelConfigurationId: string;
  modelRevision: number;
  assignmentRevision: number;
  schemaVersion: string;
  errorCode: string;
  errorMessage: string;
  createdAt: string;
  completedAt: string | null;
  criteriaCount: number;
  findingsCount: number;
  needsReviewCount: number;
}
export interface RiskRunDetail extends Omit<
  RiskRunSummary,
  "criteriaCount" | "findingsCount" | "needsReviewCount"
> {
  assessmentLimitations: string[];
  criteria: RiskCriterionResult[];
  structuredOutput: {
    schemaVersion: 1;
    overallRisk?: {
      level: RiskOverallLevel;
      rationale: string;
      assessmentMethod: string;
      requiresHumanReview: true;
      score?: number;
    };
    summary: {
      executiveSummary: string;
      preliminaryRiskLevel: string | null;
      riskRationale: string;
      assessmentLimitations: string[];
    };
    overallRecommendations: string[];
    requiresHumanReview: boolean;
  } | null;
}

export interface RiskDashboardItem {
  id: string;
  title: string;
  organizationId: string;
  organizationName: string;
  sector: string;
  canEdit: boolean;
  latest: {
    id: string;
    status: RiskRunStatus;
    stage: string;
    progressPercent: number;
    errorCode: string;
    errorMessage: string;
    createdAt: string;
    completedAt: string | null;
    riskLevel: "low" | "medium" | "high" | "critical" | null;
    requiresHumanReview: boolean;
    findingsCount: number;
    needsReviewCount: number;
  } | null;
  reportRunId: string;
}

export interface RiskDashboardData {
  items: RiskDashboardItem[];
  total: number;
  page: number;
  pageSize: number;
  statistics: {
    totalUseCases: number;
    completed: number;
    highRisk: number | null;
    needsReview: number;
    notAssessed: number;
    pending: number;
    processing: number;
    failed: number;
    findings: number;
  };
  distribution: {
    low: number;
    medium: number;
    high: number;
    critical: number;
    unknown: number;
    classified: number;
  };
  recentActivity: RiskDashboardItem[];
  organizations: { id: string; name: string }[];
  sectors: string[];
}

export interface RiskDashboardFilters {
  page?: number;
  pageSize?: number;
  search?: string;
  organizationId?: string;
  sector?: string;
  riskLevel?: string;
  status?: string;
  sort?: "asc" | "desc";
}

export function getRiskDashboard(filters: RiskDashboardFilters, signal?: AbortSignal) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== "") params.set(key, String(value));
  }
  const suffix = params.size ? `?${params.toString()}` : "";
  return grazuRequest<RiskDashboardData>(
    `/assessments/risk/dashboard${suffix}`,
    signal ? { signal } : {},
  );
}

const path = (caseId: string) => `/use-cases/${encodeURIComponent(caseId)}/assessments/risk`;
export function listRiskRuns(caseId: string, signal?: AbortSignal) {
  return grazuRequest<{ runs: RiskRunSummary[] }>(path(caseId), signal ? { signal } : {});
}
export function getRiskRun(caseId: string, runId: string, signal?: AbortSignal) {
  return grazuRequest<RiskRunDetail>(
    `${path(caseId)}/${encodeURIComponent(runId)}`,
    signal ? { signal } : {},
  );
}
export async function downloadRiskReport(caseId: string, runId: string) {
  const response = await grazuResponse(`${path(caseId)}/${encodeURIComponent(runId)}/report.pdf`);
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) {
    throw new GrazuApiError("Laporan PDF belum dapat dibuat.", 502);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-penilaian-risiko-${runId}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
export function riskRequestError(error: unknown) {
  if (error instanceof GrazuApiError) {
    if (error.status === 403) return "Anda tidak memiliki izin melihat penilaian risiko ini.";
    if (error.status === 404) return "API penilaian risiko belum tersedia untuk halaman ini.";
    if (error.status === 503)
      return `Layanan penilaian risiko belum dapat dijangkau. ${error.message}`;
    return `Permintaan penilaian gagal (HTTP ${error.status}). ${error.message}`;
  }
  return "Permintaan penilaian gagal. Periksa koneksi dan coba lagi.";
}
export function queueRiskRun(caseId: string) {
  return grazuRequest<{ id: string; status: RiskRunStatus }>(path(caseId), {
    method: "POST",
    body: "{}",
  });
}
export function retryRiskRun(caseId: string, runId: string) {
  return grazuRequest<{ id: string; status: RiskRunStatus }>(
    `${path(caseId)}/${encodeURIComponent(runId)}/retry`,
    { method: "POST", body: "{}" },
  );
}

export const riskCriteria = [
  { id: "risk_01", name: "Praktik yang dilarang" },
  { id: "risk_02", name: "Pemrosesan data spesifik" },
  { id: "risk_03", name: "Dampak terhadap hak dan akses layanan" },
  { id: "risk_04", name: "Pemrosesan data pribadi umum" },
  { id: "risk_05", name: "Pengawasan manusia" },
] as const;

export function riskCriterionName(id: string) {
  return riskCriteria.find((item) => item.id === id)?.name ?? id;
}
export function riskRunStatus(status: RiskRunStatus) {
  switch (status) {
    case "completed":
      return "Selesai";
    case "pending":
      return "Menunggu penilaian";
    case "processing":
      return "Sedang dinilai";
    case "failed":
      return "Gagal";
    case "cancelled":
      return "Dibatalkan";
  }
}
export function riskFindingLabel(status: RiskFindingStatus) {
  switch (status) {
    case "indikasi_risiko":
      return "Indikasi risiko teridentifikasi";
    case "tidak_ditemukan_indikasi":
      return "Tidak ditemukan indikasi dalam bukti yang diperiksa";
    case "bukti_belum_cukup":
      return "Bukti belum cukup";
  }
}
export function riskFindingClass(status: RiskFindingStatus) {
  return status === "indikasi_risiko"
    ? "status-danger"
    : status === "bukti_belum_cukup"
      ? "status-warning"
      : "status-info";
}
export function riskRunClass(status: RiskRunStatus) {
  return status === "completed"
    ? "status-success"
    : status === "failed"
      ? "status-danger"
      : "status-info";
}
export function riskRunMessage(status?: RiskRunStatus) {
  if (!status) return "Penilaian risiko belum tersedia untuk use case ini.";
  if (status === "processing" || status === "pending") return "Penilaian risiko sedang diproses.";
  if (status === "failed") return "Penilaian risiko belum berhasil diselesaikan.";
  if (status === "cancelled") return "Penilaian risiko dibatalkan.";
  return "Penilaian risiko selesai dan memerlukan tinjauan manusia.";
}
export function riskCounts(criteria: RiskCriterionResult[]) {
  return {
    assessed: criteria.length,
    findings: criteria.filter((item) => item.findingStatus === "indikasi_risiko").length,
    needsReview: criteria.filter((item) => item.findingStatus === "bukti_belum_cukup").length,
  };
}
export function formatRiskDate(value?: string | null) {
  if (!value) return "—";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "—"
    : new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(date);
}
export function riskAttachmentUrl(
  caseId: string,
  attachmentId: string,
  kind: "download" | "markdown",
) {
  return `/api/v1/use-cases/${encodeURIComponent(caseId)}/attachments/${encodeURIComponent(attachmentId)}/${kind}`;
}
