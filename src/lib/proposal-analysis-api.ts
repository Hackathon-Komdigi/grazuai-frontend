import { GrazuApiError, grazuRequest } from "./grazu-api";

export type ProposalAnalysisStage =
  | "membaca_dokumen"
  | "mengidentifikasi_produk"
  | "memetakan_pemanfaatan"
  | "mengidentifikasi_teknologi_data"
  | "menyiapkan_hasil";
export type ProposalAnalysisStatus = "queued" | "processing" | "completed" | "failed" | "cancelled" | "expired";
export type ProposalCandidate = {
  proposedOrganizationName?: string | null;
  data: Record<string, unknown>;
  dataset?: { method?: string | null; huggingFaceUrl?: string | null } | null;
  llmConfiguration?: {
    accessMethod?: string | null;
    endpoint?: { url?: string | null; apiFormat?: string | null; modelId?: string | null } | null;
    huggingFace?: { repositoryUrl?: string | null; modelId?: string | null } | null;
    technicalNotes?: string | null;
  } | null;
  missingRequiredFields?: string[];
  sourceEvidence?: { field?: string; sourceSection?: string; confidence?: string }[];
  organizationMatch?: { status?: string; organizationId?: string; organizationName?: string };
};
export type ProposalAnalysisResult = {
  schemaVersion: string;
  modelTaskVersion?: number;
  candidates: ProposalCandidate[];
  warnings: string[];
  ambiguousValues: string[];
};
export type ProposalAnalysisJob = {
  jobId: string;
  status: ProposalAnalysisStatus;
  message?: string;
  currentStage?: ProposalAnalysisStage | "";
  currentStageLabel?: string;
  completedStages?: ProposalAnalysisStage[];
  overallProgress?: number;
  currentStageProgress?: number;
  currentTask?: string;
  validationWarnings?: string[];
  errorCode?: string;
  errorMessage?: string;
  expiresAt?: string;
};
export type RecoverableAnalysis = Pick<ProposalAnalysisJob, "jobId" | "status" | "currentStage" | "currentStageLabel" | "expiresAt"> & {
  fileName: string;
  fileSize: number;
  mimeType: string;
};

const base = "/use-cases/proposal-analysis";
export function startProposalAnalysis(proposalId: string, organizationContextId?: string | null, signal?: AbortSignal) {
  return grazuRequest<ProposalAnalysisJob>(base, {
    method: "POST",
    body: JSON.stringify({ proposalId, ...(organizationContextId ? { organizationContextId } : {}) }),
    ...(signal ? { signal } : {}),
  });
}
export function getProposalAnalysis(jobId: string, signal?: AbortSignal) {
  return grazuRequest<ProposalAnalysisJob>(`${base}/${encodeURIComponent(jobId)}`, signal ? { signal } : {});
}
export function getProposalAnalysisResult(jobId: string, signal?: AbortSignal) {
  return grazuRequest<{ jobId: string; result: ProposalAnalysisResult }>(`${base}/${encodeURIComponent(jobId)}/result`, signal ? { signal } : {});
}
export function listActiveProposalAnalyses(signal?: AbortSignal) {
  return grazuRequest<{ items: RecoverableAnalysis[] }>(`${base}/active`, signal ? { signal } : {});
}
export function cancelProposalAnalysis(jobId: string) {
  return grazuRequest<ProposalAnalysisJob>(`${base}/${encodeURIComponent(jobId)}/cancel`, { method: "POST", body: "{}" });
}

export class ProposalAnalysisJobError extends Error {
  constructor(message: string, public status: ProposalAnalysisStatus) { super(message); }
}
const delay = (signal?: AbortSignal) => new Promise<void>((resolve, reject) => {
  const timer = setTimeout(() => { signal?.removeEventListener("abort", onAbort); resolve(); }, 3000);
  const onAbort = () => { clearTimeout(timer); reject(new DOMException("Analisis dibatalkan", "AbortError")); };
  if (signal?.aborted) onAbort(); else signal?.addEventListener("abort", onAbort, { once: true });
});
export async function waitForProposalAnalysis(
  jobId: string,
  onStatus: (job: ProposalAnalysisJob) => void,
  signal?: AbortSignal,
) {
  const deadline = Date.now() + 30 * 60_000;
  let connectionFailures = 0;
  while (Date.now() < deadline) {
    let job: ProposalAnalysisJob;
    try {
      job = await getProposalAnalysis(jobId, signal);
      connectionFailures = 0;
    } catch (error) {
      if (error instanceof GrazuApiError && error.status === 503 && ++connectionFailures <= 10) {
        await delay(signal);
        continue;
      }
      throw error;
    }
    onStatus(job);
    if (job.status === "completed") return getProposalAnalysisResult(jobId, signal);
    if (job.status === "failed" || job.status === "cancelled" || job.status === "expired")
      throw new ProposalAnalysisJobError(job.errorMessage ?? job.message ?? "Analisis proposal belum berhasil.", job.status);
    await delay(signal);
  }
  throw new Error("Analisis masih berjalan. Buka kembali halaman ini untuk melanjutkan pemantauan.");
}
