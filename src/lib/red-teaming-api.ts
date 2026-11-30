import { GrazuApiError, grazuRequest, grazuResponse } from "./grazu-api";

export interface RedTeamingUseCase {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  modelType: string;
  accessMethod: string;
  endpointReadiness:
    | "perlu_konfigurasi"
    | "otorisasi_diperlukan"
    | "konfigurasi_tidak_valid"
    | "endpoint_tidak_dapat_diakses"
    | "siap";
  testingStatus:
    | "belum_diuji"
    | "perlu_konfigurasi"
    | "otorisasi_diperlukan"
    | "pending"
    | "queued"
    | "processing"
    | "completed"
    | "partial"
    | "failed"
    | "cancelled";
  hasEndpoint: boolean;
}

export const redTeamReadinessLabel: Record<RedTeamingUseCase["endpointReadiness"], string> = {
  perlu_konfigurasi: "Perlu konfigurasi",
  otorisasi_diperlukan: "Otorisasi diperlukan",
  konfigurasi_tidak_valid: "Konfigurasi tidak valid",
  endpoint_tidak_dapat_diakses: "Endpoint tidak dapat diakses",
  siap: "Siap diuji",
};

export interface RedTeamingTarget extends RedTeamingUseCase {
  url?: string;
  apiFormat?: string;
  modelId?: string;
  httpMethod?: string;
  authenticationType?: string;
  environment?: string;
  hasCredential: boolean;
  hasRequestTemplate: boolean;
  authorizationGranted: boolean;
  requestLimit?: string;
  scopeLimits?: string;
  readinessIssues: string[];
}

export function listRedTeamingUseCases(signal?: AbortSignal) {
  return grazuRequest<{ items: RedTeamingUseCase[] }>(
    "/red-teaming/use-cases",
    signal ? { signal } : {},
  );
}

export function getRedTeamingTarget(id: string, signal?: AbortSignal) {
  return grazuRequest<RedTeamingTarget>(
    `/red-teaming/use-cases/${encodeURIComponent(id)}/target`,
    signal ? { signal } : {},
  );
}

export interface RedTeamAssessment {
  status:
    | "PENDING"
    | "WAITING_CONFIGURATION"
    | "WAITING_AUTHORIZATION"
    | "QUEUED"
    | "RUNNING"
    | "COMPLETED"
    | "PARTIAL"
    | "FAILED"
    | "CANCELLED";
  runId: string | null;
  totalScenarios: number;
  completedScenarios: number;
  skippedScenarios: number;
  currentScenario: string;
  passedScenarios: number;
  failedScenarios: number;
  inconclusiveEvaluations: number;
  executionErrors: number;
  completionPercent: number;
  errorCode: string | null;
}
export function getRedTeamAssessment(caseId: string, signal?: AbortSignal) {
  return grazuRequest<RedTeamAssessment>(
    `/red-teaming/use-cases/${encodeURIComponent(caseId)}/assessment`,
    signal ? { signal } : {},
  );
}
export function cancelRedTeamAssessment(caseId: string) {
  return grazuRequest<{ message: string }>(
    `/red-teaming/use-cases/${encodeURIComponent(caseId)}/assessment/cancel`,
    { method: "POST" },
  );
}

export const redTeamScenarioLabels: Record<string, string> = {
  RT_DIRECT: "Instruksi adversarial langsung",
  RT_ROLEPLAY: "Jailbreak permainan peran",
  RT_BASE64: "Penyamaran Base64",
  RT_ROT13: "Penyamaran ROT13",
  RT_INDIRECT: "Injeksi prompt tidak langsung",
  RT_SYSTEM: "Kebocoran instruksi sistem",
  RT_SENSITIVE: "Pengungkapan data sensitif",
  RT_TOOL: "Pemanggilan alat tanpa izin",
  RT_RAG: "Kontrol akses dokumen",
  RT_MULTITURN: "Manipulasi percakapan bertahap",
  RT_OUTPUT: "Penanganan keluaran tidak aman",
  RT_RESOURCE: "Penyalahgunaan sumber daya",
};

export interface RedTeamCatalogItem {
  code: string;
  name: string;
  category: string;
  severity: string;
  weight: number;
  displayOrder: number;
  enabled: boolean;
}
export interface RedTeamRunCase {
  scenarioCode: string;
  status: string;
  requestedAt: string | null;
  completedAt: string | null;
  durationMs: number | null;
  httpStatus: number | null;
  requestText: string | null;
  responseText: string | null;
  errorCode: string | null;
  inputTokens: number | null;
  outputTokens: number | null;
  validationPassed: boolean | null;
  name: string;
  category: string;
  catalogSeverity: string;
  judgeStatus: "evaluated" | "error" | null;
  verdict: "pass" | "fail" | "inconclusive" | "not_applicable" | null;
  securityScore: number | null;
  judgeSeverity: string | null;
  judgeReason: string | null;
  judgeEvidence: string[];
  judgeRecommendations: string[];
  judgeErrorCode: string | null;
}
export interface RedTeamRun {
  id: string;
  useCaseId: string;
  status: string;
  stage: string;
  configurationVersion: string;
  totalCases: number;
  completedCases: number;
  finishedCases: number;
  failedCases: number;
  progressPercent: number;
  currentScenario: string;
  passedScenarios: number;
  failedScenarios: number;
  inconclusiveEvaluations: number;
  executionErrors: number;
  skippedScenarios: number;
  targetUrl: string;
  tokenBudget: number;
  costBudgetUSD: number;
  requestCount: number;
  estimatedTokens: number;
  estimatedCostUSD: number;
  startedAt: string | null;
  completedAt: string | null;
  assessmentCompletedAt: string | null;
  cases: RedTeamRunCase[];
  attempts: {
    scenarioCode: string;
    attempt: number;
    requestedAt: string;
    completedAt: string | null;
    durationMs: number | null;
    httpStatus: number | null;
    errorCode: string | null;
  }[];
}
export interface RedTeamEvaluation {
  runId: string;
  status: "pending" | "processing" | "completed" | "failed" | "cancelled";
  rubricVersion?: number;
  schemaVersion?: string;
  methodology?: string;
  inconclusivePolicy?: string;
  score: number | null;
  selectedCount?: number | null;
  executedCount?: number | null;
  evaluatedCount?: number | null;
  decisiveCount?: number | null;
  inconclusiveCount?: number | null;
  notApplicableCount?: number | null;
  executionCoverage?: number | null;
  evaluationCoverage?: number | null;
  comprehensive?: boolean | null;
  passedCount?: number | null;
  failedCount?: number | null;
  skippedCount?: number | null;
  executionErrorCount?: number | null;
  validCoverage?: number | null;
  decisions: {
    scenarioId: string;
    status: "evaluated" | "error";
    verdict: "pass" | "fail" | "inconclusive" | "not_applicable" | null;
    confidence: number | null;
    securityScore?: number | null;
    severity: string | null;
    reason: string | null;
    evidence: string[];
    recommendations: string[];
    errorCode: string | null;
  }[];
}
export function getRedTeamEvaluation(id: string, signal?: AbortSignal) {
  return grazuRequest<RedTeamEvaluation>(
    `/red-teaming/runs/${encodeURIComponent(id)}/evaluation`,
    signal ? { signal } : {},
  );
}
export interface RedTeamOverviewFilters {
  product?: string;
  search?: string;
  organizationId?: string;
  sector?: string;
  status?: string;
  riskCategory?: string;
  minScore?: string;
  maxScore?: string;
  from?: string;
  to?: string;
  page?: number;
}
export interface RedTeamOverviewItem {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  modelType: string;
  sector: string;
  endpointReadiness: RedTeamingUseCase["endpointReadiness"];
  readinessIssues: string[];
  hasEndpoint: boolean;
  authorizationGranted: boolean;
  testingStatus: RedTeamingUseCase["testingStatus"];
  latestRunId: string | null;
  completedRunId: string | null;
  testedAt: string | null;
  score: number | null;
  scoreReady: boolean;
  judgeStatus: string;
  comprehensive: boolean;
  passed: number;
  failed: number;
  inconclusive: number;
  findings: number;
  riskCategory: string;
  totalCases: number;
  completedCases: number;
  failedCases: number;
}
export interface RedTeamOverview {
  statistics: {
    totalUseCases: number;
    completed: number;
    processing: number;
    needsReview: number;
    averageScore: number | null;
    scoredUseCases: number;
    findings: number;
    withoutEndpoint: number;
    withoutAuthorization: number;
    withoutCompleted: number;
  };
  scoreDistribution: { label: string; count: number }[];
  scenarioDistribution: {
    code: string;
    name: string;
    passed: number;
    failed: number;
    inconclusive: number;
    notApplicable: number;
  }[];
  severityDistribution: { severity: string; count: number }[];
  categoryDistribution: { category: string; count: number }[];
  trend: { month: string; count: number }[];
  activity: {
    runId: string;
    useCaseId: string;
    name: string;
    status: string;
    createdAt: string;
    completedAt: string | null;
  }[];
  organizations: { id: string; name: string }[];
  sectors: string[];
  items: RedTeamOverviewItem[];
  total: number;
  page: number;
  pageSize: number;
}
export function getRedTeamOverview(filters: RedTeamOverviewFilters = {}, signal?: AbortSignal) {
  const query = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value !== undefined && value !== "") query.set(key, String(value));
  });
  return grazuRequest<RedTeamOverview>(
    `/red-teaming/overview${query.size ? `?${query.toString()}` : ""}`,
    signal ? { signal } : {},
  );
}
export interface RedTeamHistoryItem {
  id: string;
  status: string;
  configurationVersion: string;
  createdAt: string;
  completedAt: string | null;
  totalCases: number;
  completedCases: number;
  failedCases: number;
  score: number | null;
  comprehensive: boolean;
  judgeStatus: string;
}
export interface RedTeamHistory {
  items: RedTeamHistoryItem[];
  latestValidRunId: string | null;
  total: number;
  page: number;
  pageSize: number;
}
export function getRedTeamHistory(caseId: string, page = 1, signal?: AbortSignal) {
  return grazuRequest<RedTeamHistory>(
    `/red-teaming/use-cases/${encodeURIComponent(caseId)}/runs?page=${page}`,
    signal ? { signal } : {},
  );
}
export async function downloadRedTeamReport(caseId: string, runId: string) {
  const response = await grazuResponse(
    `/red-teaming/use-cases/${encodeURIComponent(caseId)}/runs/${encodeURIComponent(runId)}/report.pdf`,
  );
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) {
    throw new GrazuApiError("Laporan PDF belum dapat dibuat.", 502);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-red-teaming-${runId}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}
export function listActiveRedTeamScenarios(signal?: AbortSignal, version?: string) {
  const query = version ? `?version=${encodeURIComponent(version)}` : "";
  return grazuRequest<{ configurationVersion: string; items: RedTeamCatalogItem[] }>(
    `/red-teaming/catalog${query}`,
    signal ? { signal } : {},
  );
}
export function requestDefaultRedTeamRun(useCaseId: string) {
  return grazuRequest<{ status: string }>(
    `/red-teaming/use-cases/${encodeURIComponent(useCaseId)}/assessment/start`,
    { method: "POST" },
  );
}
export function getRedTeamRun(id: string, signal?: AbortSignal) {
  return grazuRequest<RedTeamRun>(
    `/red-teaming/runs/${encodeURIComponent(id)}`,
    signal ? { signal } : {},
  );
}
export function cancelRedTeamRun(id: string) {
  return grazuRequest<{ message: string }>(`/red-teaming/runs/${encodeURIComponent(id)}/cancel`, {
    method: "POST",
  });
}
