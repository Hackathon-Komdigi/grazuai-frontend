import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Download, FolderGit2, GitBranch, ScanSearch, ShieldAlert } from "lucide-react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { pageHead } from "@/lib/grazu-navigation";
import { useGrazuSession } from "@/lib/grazu-api";
import {
  downloadDevSecOPSReport,
  getDevSecOpsOverview,
  supportsDevSecOpsScan,
  startDevSecOpsScan,
  type DevSecOpsFinding,
  type DevSecOpsUseCase,
} from "@/lib/devsecops-api";

export const Route = createFileRoute("/app/devsecops/")({
  head: () => pageHead("AI DevSecOps", "Ringkasan hasil audit statis repositori pendukung."),
  component: DevSecOpsDashboard,
});

const statusLabel: Record<string, string> = {
  pending: "Menyiapkan", queued: "Dalam antrean", running: "Sedang dipindai",
  completed: "Selesai", failed: "Gagal",
};
const severityLabel: Record<DevSecOpsFinding["severity"], string> = {
  critical: "Kritis", high: "Tinggi", medium: "Sedang", low: "Rendah", info: "Informasi",
};
const severityColors: Record<DevSecOpsFinding["severity"], string> = {
  critical: "bg-rose-600", high: "bg-orange-500", medium: "bg-amber-500",
  low: "bg-sky-500", info: "bg-slate-400",
};
const severityOrder = ["critical", "high", "medium", "low", "info"] as const;
const findingColors = ["#0f766e", "#d97706", "#2563eb", "#be123c", "#7c3aed", "#0891b2", "#65a30d", "#c2410c", "#475569", "#a21caf"];

function DevSecOpsDashboard() {
  const [search, setSearch] = useState("");
  const [runningId, setRunningId] = useState<string | null>(null);
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const queryClient = useQueryClient();
  const session = useGrazuSession();
  const overview = useQuery({
    queryKey: ["devsecops", "overview"],
    queryFn: ({ signal }) => getDevSecOpsOverview(signal),
    refetchInterval: (query) => query.state.data?.items.some((item) =>
      ["pending", "queued", "running"].includes(item.scanStatus) ||
      (item.latestCompletedScanId && !["completed", "failed"].includes(item.enrichmentStatus))) ? 10_000 : false,
  });
  const items = overview.data?.items ?? [];
  const summary = overview.data?.summary;
  const visible = items.filter((item) => [item.name, item.organizationName, item.repositoryUrl]
    .join(" ").toLowerCase().includes(search.trim().toLowerCase()));
  const canRun = Boolean(session.data?.permissions.includes("repositories.manage") &&
    session.data.permissions.includes("usecases.update"));
  const start = async (item: DevSecOpsUseCase) => {
    setRunningId(item.id);
    try {
      await startDevSecOpsScan(item.id);
      toast.success("Scan SAST dijadwalkan.");
      await queryClient.invalidateQueries({ queryKey: ["devsecops"] });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Scan belum dapat dijadwalkan.");
    } finally { setRunningId(null); }
  };
  const download = async (item: DevSecOpsUseCase) => {
    if (!item.latestCompletedScanId) return;
    setDownloadingId(item.id);
    try {
      await downloadDevSecOPSReport(item.id, item.latestCompletedScanId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Laporan belum dapat diunduh.");
    } finally { setDownloadingId(null); }
  };
  const cards = [
    { label: "Use case", value: items.length, icon: GitBranch },
    { label: "Repositori terdaftar", value: items.filter((item) => item.repositoryUrl).length, icon: FolderGit2 },
    { label: "Laporan selesai", value: summary?.completedReports ?? 0, icon: ScanSearch },
    { label: "Temuan pada scan terbaru", value: Object.values(summary?.severity ?? {}).reduce((total, n) => total + n, 0), icon: ShieldAlert },
  ];
  const totalFindings = Object.values(summary?.severity ?? {}).reduce((total, n) => total + n, 0);

  return (
    <div className="min-w-0 space-y-6">
      <header className="space-y-2">
        <h1 className="text-2xl font-semibold tracking-tight">AI DevSecOps</h1>
        <p className="max-w-3xl text-sm text-muted-foreground">
          Pantau hasil audit statis kode dan dependensi repositori pendukung. Pemindaian membaca isi repositori tanpa menjalankan aplikasi.
        </p>
      </header>
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="min-w-0 rounded-lg border bg-card p-4">
            <div className="flex items-center justify-between gap-3 text-sm text-muted-foreground">
              <span>{label}</span><Icon className="size-4 shrink-0" aria-hidden="true" />
            </div>
            <p className="mt-2 text-2xl font-semibold tabular-nums">
              {overview.isPending ? <Skeleton className="h-7 w-10" /> : value}
            </p>
          </div>
        ))}
      </div>
      <section className="overflow-hidden rounded-lg border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h2 className="font-semibold">Use case dan repositori</h2>
            <p className="text-xs text-muted-foreground">Repositori Pendukung diisi pada langkah Teknologi & Data saat registrasi use case.</p>
          </div>
          <Input aria-label="Cari use case atau repositori" placeholder="Cari use case atau repositori"
            value={search} onChange={(event) => setSearch(event.target.value)} className="w-full sm:max-w-xs" />
        </div>
        {overview.isError ? (
          <div className="p-6 text-sm"><p>Data DevSecOps belum dapat dimuat.</p>
            <Button variant="outline" size="sm" className="mt-3" onClick={() => void overview.refetch()}>Coba lagi</Button></div>
        ) : overview.isPending ? (
          <div className="space-y-3 p-4"><Skeleton className="h-12 w-full" /><Skeleton className="h-12 w-full" /></div>
        ) : visible.length === 0 ? (
          <div className="p-8 text-center text-sm text-muted-foreground">
            {items.length === 0 ? "Belum ada use case terdaftar yang dapat Anda akses." : "Tidak ada hasil pencarian."}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[840px] text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr>
                {["Use case", "Organisasi", "Repositori Pendukung", "Scan terakhir", "Temuan", "Aksi"].map((label) =>
                  <th key={label} scope="col" className="px-4 py-3 font-medium">{label}</th>)}
              </tr></thead>
              <tbody>{visible.map((item) => (
                <tr key={item.id} className="border-t align-top">
                  <td className="max-w-72 px-4 py-4 font-medium"><Link to="/app/devsecops/repositories/$id"
                    params={{ id: item.id }} className="text-primary hover:underline">{item.name}</Link></td>
                  <td className="px-4 py-4">{item.organizationName}</td>
                  <td className="max-w-64 px-4 py-4">
                    {item.repositoryUrl ? <span className="break-all">{item.repositoryUrl}</span> :
                      <Link to="/app/use-cases/$id/edit" params={{ id: item.id }} className="text-primary hover:underline">Tambahkan repositori</Link>}
                  </td>
                  <td className="px-4 py-4">{statusLabel[item.scanStatus] ?? "Belum dipindai"}
                    {item.scanCompletedAt && <span className="mt-1 block text-xs text-muted-foreground">
                      {new Date(item.scanCompletedAt).toLocaleString("id-ID")}</span>}</td>
                  <td className="px-4 py-4 tabular-nums">{item.latestCompletedScanId ? item.findingCount : "—"}</td>
                  <td className="px-4 py-4"><div className="flex flex-wrap gap-2">
                    <Button size="sm" disabled={!canRun || !overview.data?.workflowConfigured ||
                      !supportsDevSecOpsScan(item.repositoryUrl) ||
                      ["pending", "queued", "running"].includes(item.scanStatus) || runningId !== null}
                      onClick={() => void start(item)}>{runningId === item.id ? "Menjadwalkan…" : "Jalankan scan"}</Button>
                    {item.latestCompletedScanId && <Button size="sm" variant="outline" disabled={downloadingId !== null}
                      onClick={() => void download(item)}><Download className="mr-1 size-3.5" />
                      {downloadingId === item.id ? "Menyiapkan…" : "PDF"}</Button>}
                  </div></td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        )}
      </section>
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 rounded-lg border bg-card p-5">
          <h2 className="font-semibold">Temuan menurut tingkat keparahan</h2>
          <p className="mt-1 text-xs text-muted-foreground">Hasil scan selesai terbaru per use case.</p>
          {totalFindings === 0 ? <p className="mt-8 text-sm text-muted-foreground">Belum ada temuan dari laporan scan.</p> :
            <div className="mt-6 space-y-3">{severityOrder.map((level) => {
              const count = summary?.severity[level] ?? 0;
              return <div key={level} className="grid grid-cols-[5rem_minmax(0,1fr)_2rem] items-center gap-3 text-sm">
                <span>{severityLabel[level]}</span><div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className={`h-full rounded-full ${severityColors[level]}`} style={{ width: `${count / totalFindings * 100}%` }} />
                </div><span className="text-right tabular-nums">{count}</span></div>;
            })}</div>}
        </section>
        <section className="min-w-0 rounded-lg border bg-card p-5">
          <h2 className="font-semibold">Sumber temuan</h2>
          <p className="mt-1 text-xs text-muted-foreground">Pemeriksaan kode SAST dan kerentanan dependensi.</p>
          {totalFindings === 0 ? <p className="mt-8 text-sm text-muted-foreground">Distribusi akan tersedia setelah scan selesai.</p> :
            <div className="mt-6 space-y-4">{Object.entries(summary?.categories ?? {}).map(([category, count]) =>
              <div key={category}><div className="mb-2 flex justify-between gap-3 text-sm"><span>{category}</span>
                <span className="tabular-nums">{count}</span></div><div className="h-2.5 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-teal-600" style={{ width: `${count / totalFindings * 100}%` }} /></div></div>)}</div>}
        </section>
      </div>
      <section className="min-w-0 rounded-lg border bg-card p-4 sm:p-5">
        <div>
          <h2 className="font-semibold">10 temuan teratas dari seluruh use case</h2>
          <p className="mt-1 text-xs text-muted-foreground">Frekuensi temuan pada laporan selesai terbaru per use case yang dapat Anda akses.</p>
        </div>
        {(summary?.topFindings.length ?? 0) === 0 ? (
          <p className="py-10 text-center text-sm text-muted-foreground">Grafik tersedia setelah ada temuan hasil scan.</p>
        ) : (
          <div className="mt-4 grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
            <div className="h-64 min-w-0" role="img" aria-label={`Diagram lingkaran ${summary?.topFindings.length} temuan teratas`}>
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={summary?.topFindings ?? []} dataKey="count" nameKey="name" cx="50%" cy="50%" innerRadius={54} outerRadius={95} stroke="var(--card)">
                    {summary?.topFindings.map((item, index) => <Cell key={item.name} fill={findingColors[index % findingColors.length]} />)}
                  </Pie>
                  <Tooltip formatter={(value, name) => [`${value} temuan`, name]} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <ol className="min-w-0 space-y-2 text-sm">
              {summary?.topFindings.map((item, index) => (
                <li key={item.name} className="flex min-w-0 items-start gap-3">
                  <span className="mt-1.5 size-2.5 shrink-0 rounded-full" style={{ backgroundColor: findingColors[index % findingColors.length] }} />
                  <span className="min-w-0 flex-1 break-words">{item.name}</span>
                  <span className="tabular-nums font-semibold">{item.count}</span>
                </li>
              ))}
            </ol>
          </div>
        )}
      </section>
      <div className="grid min-w-0 gap-4 xl:grid-cols-[minmax(0,1.7fr)_minmax(18rem,1fr)]">
        <section className="min-w-0 overflow-hidden rounded-lg border bg-card">
          <div className="border-b p-5"><h2 className="font-semibold">Temuan terbaru</h2>
            <p className="mt-1 text-xs text-muted-foreground">Prioritaskan temuan berdasarkan tingkat keparahan dan lokasi kode.</p></div>
          {(summary?.recentFindings.length ?? 0) === 0 ? <p className="p-5 text-sm text-muted-foreground">Belum ada temuan yang dapat ditampilkan.</p> :
            <div className="overflow-x-auto"><table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-muted/40 text-xs text-muted-foreground"><tr>
                {["Temuan", "Use case", "Keparahan", "Lokasi"].map((label) => <th key={label} className="px-4 py-3 font-medium">{label}</th>)}
              </tr></thead><tbody>{summary?.recentFindings.map((finding, index) =>
                <tr key={`${finding.scanId}-${index}`} className="border-t align-top">
                  <td className="max-w-64 px-4 py-3"><Link to="/app/devsecops/repositories/$id"
                    params={{ id: finding.useCaseId }} className="font-medium text-primary hover:underline">{finding.title}</Link>
                    {finding.cveId && <span className="mt-1 block text-xs text-muted-foreground">{finding.cveId}</span>}</td>
                  <td className="max-w-52 px-4 py-3">{finding.useCaseName}</td>
                  <td className="px-4 py-3">{severityLabel[finding.severity]}</td>
                  <td className="max-w-52 break-all px-4 py-3 text-xs">{finding.filePath || "—"}{finding.line ? `:${finding.line}` : ""}</td>
                </tr>)}</tbody></table></div>}
        </section>
        <div className="min-w-0 space-y-4">
          <section className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Rekomendasi utama</h2>
            {(summary?.recommendations.length ?? 0) === 0 ? <p className="mt-4 text-sm text-muted-foreground">Rekomendasi muncul setelah pemindai mengirim temuan.</p> :
              <ul className="mt-4 space-y-4">{summary?.recommendations.slice(0, 5).map((item, index) =>
                <li key={`${item.useCaseId}-${index}`} className="border-l-2 border-teal-600 pl-3 text-sm">
                  <p className="font-medium">{item.finding}</p><p className="mt-1 text-muted-foreground">{item.recommendation}</p>
                </li>)}</ul>}
          </section>
          <section className="rounded-lg border bg-card p-5"><h2 className="font-semibold">Referensi CVE teratas</h2>
            {(summary?.topCves.length ?? 0) === 0 ? <p className="mt-4 text-sm text-muted-foreground">Belum ada CVE pada laporan terbaru.</p> :
              <ul className="mt-4 flex flex-wrap gap-2">{summary?.topCves.map((cve) =>
                <li key={cve} className="rounded-md border bg-muted/30 px-2.5 py-1 text-xs font-medium">{cve}</li>)}</ul>}
          </section>
        </div>
      </div>
    </div>
  );
}
