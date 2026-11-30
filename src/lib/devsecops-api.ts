import { GrazuApiError, grazuRequest, grazuResponse } from "./grazu-api";

export interface DevSecOpsUseCase {
  id: string;
  organizationId: string;
  organizationName: string;
  name: string;
  repositoryUrl: string;
  latestScanId: string | null;
  scanStatus: string;
  scanCreatedAt: string | null;
  scanCompletedAt: string | null;
  findingCount: number;
  latestCompletedScanId: string | null;
  reportCompletedAt: string | null;
  enrichmentStatus: "" | "pending" | "running" | "completed" | "failed";
}

export interface DevSecOPSSummary {
  completedReports: number;
  severity: Record<DevSecOpsFinding["severity"], number>;
  categories: Record<string, number>;
  topCves: string[];
  topFindings: Array<{ name: string; count: number }>;
  recentFindings: Array<Pick<DevSecOpsFinding, "title" | "severity" | "cveId" | "filePath" | "line" | "recommendation"> & {
    useCaseId: string; useCaseName: string; scanId: string; category: string;
  }>;
  recommendations: Array<{ useCaseId: string; useCaseName: string; severity: DevSecOpsFinding["severity"]; finding: string; recommendation: string }>;
}

export interface DevSecOpsFinding {
  id: string;
  title: string;
  severity: "critical" | "high" | "medium" | "low" | "info";
  cveId?: string;
  filePath: string;
  line?: number;
  description: string;
  recommendation: string;
  actions?: string[];
}

export interface DevSecOpsScan {
  id: string;
  useCaseId: string;
  status: "pending" | "queued" | "running" | "completed" | "failed";
  repositoryUrl: string;
  report?: {
    scanner: string;
    branch: string;
    commit: string;
    scannedAt: string;
    topCves: string[];
    findings: DevSecOpsFinding[];
  };
  errorCode: string | null;
  createdAt: string;
  completedAt: string | null;
  enrichmentStatus: "" | "pending" | "running" | "completed" | "failed";
}

export function supportsDevSecOpsScan(repositoryUrl: string) {
  return /^https:\/\/github\.com\/[A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+\/?$/.test(repositoryUrl);
}

export function getDevSecOpsOverview(signal?: AbortSignal) {
  return grazuRequest<{ items: DevSecOpsUseCase[]; workflowConfigured: boolean; summary: DevSecOPSSummary }>(
    "/devsecops/overview",
    signal ? { signal } : {},
  );
}

export async function downloadDevSecOPSReport(useCaseId: string, scanId: string) {
  const response = await grazuResponse(`/devsecops/use-cases/${encodeURIComponent(useCaseId)}/scans/${encodeURIComponent(scanId)}/report.pdf`);
  if (!response.headers.get("content-type")?.startsWith("application/pdf")) {
    throw new GrazuApiError("Laporan PDF belum dapat dibuat.", 502);
  }
  const url = URL.createObjectURL(await response.blob());
  try {
    const link = document.createElement("a");
    link.href = url;
    link.download = `laporan-devsecops-${scanId}.pdf`;
    document.body.append(link);
    link.click();
    link.remove();
  } finally {
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  }
}

export function getDevSecOpsScans(useCaseId: string, signal?: AbortSignal) {
  return grazuRequest<{ items: DevSecOpsScan[] }>(
    `/devsecops/use-cases/${encodeURIComponent(useCaseId)}/scans`,
    signal ? { signal } : {},
  );
}

export function startDevSecOpsScan(useCaseId: string) {
  return grazuRequest<{ scanId: string; status: string }>(
    `/devsecops/use-cases/${encodeURIComponent(useCaseId)}/scans`,
    { method: "POST" },
  );
}
