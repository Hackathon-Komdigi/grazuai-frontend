import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/grazu-navigation";
import { useGrazuSession } from "@/lib/grazu-api";
import {
  getDevSecOpsOverview,
  getDevSecOpsScans,
  downloadDevSecOPSReport,
  supportsDevSecOpsScan,
  startDevSecOpsScan,
  type DevSecOpsFinding,
} from "@/lib/devsecops-api";

export const Route = createFileRoute("/app/devsecops/repositories/$id")({
  head: () => pageHead("Detail AI DevSecOps", "Hasil audit statis repositori pendukung."),
  component: DevSecOpsDetail,
});

const severityTone: Record<DevSecOpsFinding["severity"], string> = {
  critical: "text-rose-700 dark:text-rose-300",
  high: "text-orange-700 dark:text-orange-300",
  medium: "text-amber-700 dark:text-amber-300",
  low: "text-blue-700 dark:text-blue-300",
  info: "text-muted-foreground",
};
const severityLabel: Record<DevSecOpsFinding["severity"], string> = {
  critical: "Kritis", high: "Tinggi", medium: "Sedang", low: "Rendah", info: "Informasi",
};

function DevSecOpsDetail() {
  const [downloading, setDownloading] = useState(false);
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const client = useQueryClient();
  const overview = useQuery({
    queryKey: ["devsecops", "overview"],
    queryFn: ({ signal }) => getDevSecOpsOverview(signal),
  });
  const scans = useQuery({
    queryKey: ["devsecops", "scans", id],
    queryFn: ({ signal }) => getDevSecOpsScans(id, signal),
    refetchInterval: (query) =>
      query.state.data?.items.some((scan) => ["pending", "queued", "running"].includes(scan.status) ||
        (scan.status === "completed" && !["completed", "failed"].includes(scan.enrichmentStatus)))
        ? 5000
        : false,
  });
  const item = overview.data?.items.find((candidate) => candidate.id === id);
  const latest = scans.data?.items[0];
  const latestCompleted = scans.data?.items.find((scan) => scan.status === "completed");
  const completedReport = latestCompleted?.report;
  const canRun = Boolean(
    session.data?.permissions.includes("repositories.manage") &&
    session.data.permissions.includes("usecases.update"),
  );
  const start = async () => {
    try {
      await startDevSecOpsScan(id);
      toast.success("Scan SAST dijadwalkan.");
      await client.invalidateQueries({ queryKey: ["devsecops"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Scan belum dapat dijadwalkan.");
    }
  };

  return (
    <div className="space-y-6">
      <Link to="/app/devsecops" className="text-sm text-primary hover:underline">
        ← Kembali ke AI DevSecOps
      </Link>
      {overview.isPending || scans.isPending ? (
        <p className="text-sm text-muted-foreground">Memuat hasil scan…</p>
      ) : overview.isError || scans.isError ? (
        <div role="alert" className="rounded-lg border p-5 text-sm">
          Hasil DevSecOps belum dapat dimuat.{" "}
          <Button
            variant="link"
            onClick={() => {
              void overview.refetch();
              void scans.refetch();
            }}
          >
            Coba lagi
          </Button>
        </div>
      ) : !item ? (
        <p role="alert" className="rounded-lg border p-5 text-sm">
          Use case tidak ditemukan atau tidak dapat Anda akses.
        </p>
      ) : (
        <>
          <header className="flex flex-wrap items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-xs text-muted-foreground">{item.organizationName}</p>
              <h1 className="mt-1 text-2xl font-semibold">{item.name}</h1>
              <p className="mt-2 break-all text-sm text-muted-foreground">
                {item.repositoryUrl || "Repositori Pendukung belum diisi."}
              </p>
            </div>
            <div className="flex flex-wrap gap-2"><Button
              disabled={
                !canRun ||
                !overview.data?.workflowConfigured ||
                !supportsDevSecOpsScan(item.repositoryUrl) ||
                ["pending", "queued", "running"].includes(latest?.status ?? "")
              }
              onClick={() => void start()}
            >
              {latest ? "Uji ulang SAST" : "Jalankan scan SAST"}
            </Button>
            {latestCompleted && <Button variant="outline" disabled={downloading} onClick={() => {
              setDownloading(true);
              void downloadDevSecOPSReport(id, latestCompleted.id)
                .catch((error) => toast.error(error instanceof Error ? error.message : "Laporan belum dapat diunduh."))
                .finally(() => setDownloading(false));
            }}>{downloading ? "Menyiapkan PDF…" : "Unduh laporan PDF"}</Button>}</div>
          </header>
          {!item.repositoryUrl && (
            <p className="rounded-lg border p-4 text-sm">
              <Link to="/app/use-cases/$id/edit" params={{ id }} className="text-primary underline">
                Isi Repositori Pendukung
              </Link>{" "}
              pada langkah Teknologi & Data untuk mengaktifkan scan.
            </p>
          )}
          {item.repositoryUrl && !supportsDevSecOpsScan(item.repositoryUrl) && (
            <p className="rounded-lg border p-4 text-sm text-muted-foreground">
              Workflow SAST saat ini mendukung repositori GitHub dengan format
              https://github.com/organisasi/repositori.
            </p>
          )}
          <section className="rounded-lg border bg-card p-5">
            <h2 className="font-semibold">Hasil scan terbaru</h2>
            {!latest ? (
              <p className="mt-2 text-sm text-muted-foreground">
                Belum ada hasil scan untuk use case ini.
              </p>
            ) : (
              <div className="mt-3 space-y-3 text-sm">
                <p>
                  Status:{" "}
                  <strong>
                    {latest.status === "completed"
                      ? "Selesai"
                      : latest.status === "failed"
                        ? "Gagal"
                        : "Dalam proses"}
                  </strong>
                </p>
                <p className="text-muted-foreground">
                  Dijadwalkan {new Date(latest.createdAt).toLocaleString("id-ID")}
                </p>
                {latest.errorCode && (
                  <p className="text-rose-700 dark:text-rose-300">
                    Kode kendala: {latest.errorCode}
                  </p>
                )}
                {latest.report && (
                  <div className="grid gap-3 border-t pt-4 sm:grid-cols-3">
                    <div>
                      <p className="text-xs text-muted-foreground">Pemindai</p>
                      <p>{latest.report.scanner}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Branch</p>
                      <p className="break-all">{latest.report.branch || "—"}</p>
                    </div>
                    <div>
                      <p className="text-xs text-muted-foreground">Temuan</p>
                      <p className="text-xl font-semibold tabular-nums">
                        {latest.report.findings.length}
                      </p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </section>
          {completedReport && (
            <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_16rem]">
              <section className="min-w-0 rounded-lg border bg-card p-5">
                <h2 className="font-semibold">Temuan dari scan selesai terakhir</h2>
                {latestCompleted?.enrichmentStatus !== "completed" && <p className="mt-2 text-xs text-muted-foreground">
                  {latestCompleted?.enrichmentStatus === "failed"
                    ? "Terjemahan belum tersedia; data asli pemindai tetap ditampilkan."
                    : "Terjemahan bahasa Indonesia dan saran perbaikan sedang disiapkan."}
                </p>}
                {completedReport.findings.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Pemindai tidak melaporkan temuan.
                  </p>
                ) : (
                  <ul className="mt-4 space-y-3">
                    {completedReport.findings.map((finding) => (
                      <li key={finding.id} className="rounded-md border p-4 text-sm">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <h3 className="font-medium">{finding.title}</h3>
                          <span
                            className={`text-xs font-semibold uppercase ${severityTone[finding.severity]}`}
                          >
                            {severityLabel[finding.severity]}
                          </span>
                        </div>
                        <p className="mt-1 break-all text-xs text-muted-foreground">
                          {finding.filePath || "Lokasi tidak tersedia"}
                          {finding.line ? `:${finding.line}` : ""}
                          {finding.cveId ? ` · ${finding.cveId}` : ""}
                        </p>
                        <p className="mt-3 whitespace-pre-wrap">{finding.description}</p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
              <aside className="rounded-lg border bg-card p-5">
                <h2 className="font-semibold">10 CVE teratas</h2>
                {completedReport.topCves.length === 0 ? (
                  <p className="mt-3 text-sm text-muted-foreground">
                    Tidak ada referensi CVE pada laporan ini.
                  </p>
                ) : (
                  <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                    {completedReport.topCves.map((cve) => (
                      <li key={cve}>{cve}</li>
                    ))}
                  </ol>
                )}
              </aside>
            </div>
          )}
          {completedReport && completedReport.findings.length > 0 && (
            <section className="min-w-0 rounded-lg border bg-card p-5">
              <h2 className="font-semibold">Rekomendasi dan saran perbaikan</h2>
              <p className="mt-1 text-xs text-muted-foreground">Tindak lanjut untuk setiap temuan pada scan selesai terakhir.</p>
              <ol className="mt-4 grid gap-4 xl:grid-cols-2">
                {completedReport.findings.map((finding) => (
                  <li key={finding.id} className="min-w-0 rounded-md border p-4 text-sm">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h3 className="min-w-0 break-words font-medium">{finding.title}</h3>
                      <span className={severityTone[finding.severity]}>{severityLabel[finding.severity]}</span>
                    </div>
                    <p className="mt-3 whitespace-pre-wrap text-muted-foreground">{finding.recommendation || "Tinjau temuan dan verifikasi advisori atau aturan pemindai sebelum memperbaiki."}</p>
                    {finding.actions && finding.actions.length > 0 && (
                      <ul className="mt-3 list-disc space-y-1 pl-5">
                        {finding.actions.map((action, index) => <li key={`${finding.id}-${index}`} className="break-words">{action}</li>)}
                      </ul>
                    )}
                  </li>
                ))}
              </ol>
            </section>
          )}
        </>
      )}
    </div>
  );
}
