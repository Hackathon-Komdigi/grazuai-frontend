import {
  getRiskDashboard,
  riskOverallLevelLabel,
  type RiskDashboardItem,
} from "./risk-assessment-api";
import {
  getEthicsOverview,
  formatEthicsScore,
  type EthicsOverviewItem,
} from "./ethics-assessment-api";
import { getRedTeamOverview, type RedTeamOverviewItem } from "./red-teaming-api";
import { getDevSecOpsOverview, type DevSecOpsUseCase } from "./devsecops-api";

async function allPages<T>(
  fetchPage: (page: number) => Promise<{ items: T[]; total: number; pageSize: number }>,
) {
  const first = await fetchPage(1);
  const count = Math.ceil(first.total / first.pageSize);
  if (count <= 1) return first.items;
  const rest = await Promise.all(
    Array.from({ length: count - 1 }, (_, index) => fetchPage(index + 2)),
  );
  return [...first.items, ...rest.flatMap((page) => page.items)];
}

export const useCaseAssessmentLists = {
  risk: (signal?: AbortSignal) =>
    allPages<RiskDashboardItem>((page) => getRiskDashboard({ page, pageSize: 50 }, signal)),
  ethics: (signal?: AbortSignal) =>
    allPages<EthicsOverviewItem>((page) => getEthicsOverview({ page, pageSize: 50 }, signal)),
  redTeam: (signal?: AbortSignal) =>
    allPages<RedTeamOverviewItem>((page) => getRedTeamOverview({ page }, signal)),
  devSecOps: (signal?: AbortSignal) => getDevSecOpsOverview(signal).then((data) => data.items),
};

export function assessedRisk(item?: RiskDashboardItem) {
  if (!item?.latest) return "Belum Dinilai";
  if (item.latest.status !== "completed") {
    return {
      pending: "Menunggu",
      processing: "Sedang diproses",
      failed: "Gagal",
      cancelled: "Dibatalkan",
    }[item.latest.status];
  }
  return riskOverallLevelLabel(item.latest.riskLevel);
}

export function assessedEthics(item?: EthicsOverviewItem) {
  if (!item?.latest) return "Belum Dinilai";
  if (item.latest.status !== "completed") {
    return {
      waiting_for_documents: "Menunggu dokumen",
      queued: "Dalam antrean",
      processing: "Sedang diproses",
      failed: "Gagal",
      cancelled: "Dibatalkan",
    }[item.latest.status];
  }
  const score =
    item.latest.scoreStatus === "provisional"
      ? item.latest.provisionalOverallScore
      : item.latest.scoreStatus === "insufficient_evidence" || item.latest.scoreStatus === "invalid"
        ? null
        : (item.latest.finalOverallScore ?? item.latest.overallScore);
  if (score == null) return "Skor belum dapat ditentukan";
  return `${formatEthicsScore(score)}/100`;
}

const redTeamRisks: Record<string, string> = {
  critical: "Kritis",
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
  none: "Tanpa temuan",
  unknown: "Belum tersedia",
};

export function assessedRedTeam(item?: RedTeamOverviewItem) {
  if (!item) return "Belum diuji";
  if (!item.completedRunId) {
    return (
      {
        belum_diuji: "Belum diuji",
        perlu_konfigurasi: "Perlu konfigurasi",
        otorisasi_diperlukan: "Otorisasi diperlukan",
        pending: "Menunggu",
        queued: "Dalam antrean",
        processing: "Sedang diproses",
        completed: "Selesai",
        partial: "Selesai · penilaian parsial",
        failed: "Gagal",
        cancelled: "Dibatalkan",
      }[item.testingStatus] ?? "Belum ada hasil"
    );
  }
  if (item.score == null && item.judgeStatus === "failed") return "Penilaian gagal";
  if (item.score == null && !item.scoreReady) return "Menunggu penilaian";
  const conclusion = redTeamRisks[item.riskCategory] ?? "Belum tersedia";
  return item.score == null
    ? conclusion
    : `${conclusion} · ${item.score.toFixed(2)}${item.comprehensive ? "" : " · parsial"}`;
}

export function assessedDevSecOps(item?: DevSecOpsUseCase) {
  if (!item) return "Belum dipindai";
  if (!item.latestCompletedScanId) {
    return (
      {
        pending: "Menyiapkan",
        queued: "Dalam antrean",
        running: "Sedang dipindai",
        failed: "Gagal",
      }[item.scanStatus] ?? "Belum dipindai"
    );
  }
  return `Selesai · ${item.findingCount} temuan`;
}
