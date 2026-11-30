import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { FileDown, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { RedTeamDashboardAnalytics } from "@/components/grazu/red-team-dashboard-analytics";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
import {
  downloadRedTeamReport,
  getRedTeamOverview,
  requestDefaultRedTeamRun,
  redTeamReadinessLabel,
  type RedTeamOverviewFilters,
  type RedTeamOverviewItem,
} from "@/lib/red-teaming-api";

export const Route = createFileRoute("/app/red-teaming/")({
  validateSearch: (search: Record<string, unknown>): RedTeamOverviewFilters => {
    const filters: RedTeamOverviewFilters = {};
    for (const key of [
      "product",
      "search",
      "organizationId",
      "sector",
      "status",
      "riskCategory",
      "minScore",
      "maxScore",
      "from",
      "to",
    ] as const) {
      if (typeof search[key] === "string") filters[key] = search[key];
    }
    const page = Number(search["page"]);
    if (Number.isInteger(page) && page > 1 && page <= 100000) filters.page = page;
    return filters;
  },
  head: () => pageHead("Dashboard AI Red Teaming", "Hasil pengujian keamanan yang tersimpan."),
  component: RedTeamingDashboard,
});

const statuses: Record<string, string> = {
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
};
const risks: Record<string, string> = {
  critical: "Kritis",
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
  none: "Tanpa temuan",
  unknown: "Belum tersedia",
};
const statusTone: Record<string, string> = {
  completed: "text-emerald-700 dark:text-emerald-300",
  partial: "text-amber-700 dark:text-amber-300",
  pending: "text-amber-700 dark:text-amber-300",
  queued: "text-amber-700 dark:text-amber-300",
  processing: "text-amber-700 dark:text-amber-300",
  failed: "text-rose-700 dark:text-rose-300",
  cancelled: "text-muted-foreground",
  belum_diuji: "text-muted-foreground",
  perlu_konfigurasi: "text-muted-foreground",
  otorisasi_diperlukan: "text-amber-700 dark:text-amber-300",
};
const riskTone: Record<string, string> = {
  critical: "text-rose-700 dark:text-rose-300",
  high: "text-orange-700 dark:text-orange-300",
  medium: "text-amber-700 dark:text-amber-300",
  low: "text-emerald-700 dark:text-emerald-300",
  none: "text-emerald-700 dark:text-emerald-300",
  unknown: "text-muted-foreground",
};
const dateLabel = (value: string | null) =>
  value
    ? new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(
        new Date(value),
      )
    : "—";
const scoreLabel = (item: RedTeamOverviewItem) =>
  item.score == null
    ? item.judgeStatus === "failed"
      ? "Penilaian gagal"
      : item.scoreReady
        ? "Skor belum dapat dihitung"
        : item.completedRunId
          ? "Menunggu penilaian"
          : "—"
    : `${item.score.toFixed(2)}${item.comprehensive ? "" : " · parsial"}`;

function RedTeamingDashboard() {
  const filters = Route.useSearch();
  const navigate = useNavigate();
  const session = useGrazuSession();
  const [runningId, setRunningId] = useState<string | null>(null);
  const [reportingId, setReportingId] = useState<string | null>(null);
  const overview = useQuery({
    queryKey: ["red-team-overview", session.data?.user.id, filters],
    queryFn: ({ signal }) => getRedTeamOverview(filters, signal),
    enabled: session.isSuccess,
    retry: false,
    refetchInterval: (query) => ((query.state.data?.statistics.processing ?? 0) > 0 ? 5000 : 30000),
  });
  const canRun = Boolean(
    session.data?.permissions.includes("redteam.run") &&
    session.data?.permissions.includes("usecases.update"),
  );
  const hasFilter = Object.values(filters).some((value) => value !== "" && value !== 1);
  const update = (change: Partial<RedTeamOverviewFilters>, resetPage = true) =>
    void navigate({
      to: "/app/red-teaming",
      search: (current) => ({ ...current, ...change, ...(resetPage ? { page: 1 } : {}) }),
    });
  const data = overview.data;
  const downloadReport = async (item: RedTeamOverviewItem) => {
    if (!item.completedRunId || reportingId) return;
    setReportingId(item.id);
    try {
      await downloadRedTeamReport(item.id, item.completedRunId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Laporan PDF belum dapat diunduh.");
    } finally {
      setReportingId(null);
    }
  };
  const startAssessment = async (item: RedTeamOverviewItem) => {
    if (!canRun || runningId) return;
    setRunningId(item.id);
    try {
      await requestDefaultRedTeamRun(item.id);
      toast.success(`Pengujian ${item.name} dijadwalkan dengan konfigurasi aktif.`);
      await overview.refetch();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Pengujian belum dapat dijadwalkan.");
    } finally {
      setRunningId(null);
    }
  };
  const cards = data
    ? [
        [
          "Total Use Case",
          String(data.statistics.totalUseCases),
          "Use case yang dapat diakses dalam filter saat ini.",
        ],
        [
          "Selesai Diuji",
          String(data.statistics.completed),
          "Memiliki penilaian tersimpan yang selesai.",
        ],
        [
          "Sedang Diproses",
          String(data.statistics.processing),
          "Pengujian terbaru menunggu atau berjalan.",
        ],
        [
          "Memerlukan Tinjauan",
          String(data.statistics.needsReview),
          "Ada temuan atau penilaian belum lengkap.",
        ],
        [
          "Rata-rata Skor Ketahanan",
          data.statistics.averageScore == null ? "—" : data.statistics.averageScore.toFixed(2),
          `Dari ${data.statistics.scoredUseCases} use case dengan hasil penilaian berskor.`,
        ],
        [
          "Total Temuan Keamanan",
          String(data.statistics.findings),
          "Putusan gagal pada penilaian sah terakhir.",
        ],
      ]
    : [];
  return (
    <div className="min-w-0 space-y-5 pb-10">
      <header>
        <h1 className="text-2xl font-semibold">Dashboard AI Red Teaming</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Pantau kesiapan target, kemajuan pengujian, putusan skenario, dan temuan keamanan dari
          hasil yang tersimpan.
        </p>
      </header>
      {overview.isPending && (
        <div role="status" aria-label="Memuat dashboard Red Teaming" className="space-y-4">
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-6">
            {Array.from({ length: 6 }, (_, i) => (
              <Skeleton key={i} className="h-28" />
            ))}
          </div>
          <Skeleton className="h-56" />
          <Skeleton className="h-80" />
        </div>
      )}
      {overview.isError && (
        <div role="alert" className="rounded-md border bg-card p-6 text-sm">
          Dashboard Red Teaming belum dapat dimuat. Periksa koneksi atau akses Anda.
          <Button className="mt-3 block" variant="outline" onClick={() => void overview.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {data && (
        <>
          <section
            aria-label="Ringkasan pengujian"
            className="grid grid-cols-2 gap-3 xl:grid-cols-3 2xl:grid-cols-6"
          >
            {cards.map(([label, value, description]) => (
              <div key={label} className="rounded-md border bg-card p-4" title={description}>
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="mt-2 text-2xl font-semibold tabular-nums text-teal-800 dark:text-teal-200">
                  {value}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">{description}</p>
              </div>
            ))}
          </section>
          {data.statistics.totalUseCases > 0 &&
            (data.statistics.withoutEndpoint > 0 ||
              data.statistics.withoutAuthorization > 0 ||
              data.statistics.withoutCompleted > 0) && (
              <div
                role="status"
                className="rounded-md border border-teal-200 bg-teal-50/70 px-4 py-3 text-sm text-teal-950 dark:border-teal-900 dark:bg-teal-950/30 dark:text-teal-100"
              >
                {data.statistics.withoutEndpoint > 0 && (
                  <p>
                    {data.statistics.withoutEndpoint} use case belum memiliki endpoint inferensi.
                    Lengkapi konfigurasi pada pendaftaran use case.
                  </p>
                )}
                {data.statistics.withoutAuthorization > 0 && (
                  <p>{data.statistics.withoutAuthorization} use case belum berstatus terdaftar.</p>
                )}
                {data.statistics.withoutCompleted > 0 && (
                  <p>
                    {data.statistics.withoutCompleted} use case belum diuji hingga selesai. Skor
                    keamanan akan muncul setelah target yang diotorisasi selesai diuji dan dinilai.
                  </p>
                )}
              </div>
            )}
          <RedTeamDashboardAnalytics data={data} />
          <section className="rounded-md border bg-card" aria-labelledby="red-team-table-title">
            <div className="p-5">
              <h2 id="red-team-table-title" className="text-base font-semibold">
                Use Case dan Pengujian Red Teaming
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Skor dari hasil dengan cakupan belum lengkap ditandai sebagai parsial.
              </p>
              <div className="mt-4 grid min-w-0 gap-2 sm:grid-cols-2 lg:grid-cols-4 [&>*]:min-w-0">
                <form
                  className="flex min-w-0 gap-2 sm:col-span-2"
                  onSubmit={(event) => {
                    event.preventDefault();
                    update({
                      search: String(new FormData(event.currentTarget).get("search") ?? "").trim(),
                    });
                  }}
                >
                  <Input
                    key={filters.search ?? ""}
                    name="search"
                    aria-label="Filter nama produk"
                    placeholder="Cari nama produk AI"
                    defaultValue={filters.search ?? ""}
                  />
                  <Button type="submit" variant="outline">
                    Cari
                  </Button>
                </form>
                <select
                  aria-label="Filter organisasi"
                  className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                  value={filters.organizationId ?? ""}
                  onChange={(event) => update({ organizationId: event.target.value })}
                >
                  <option value="">Semua organisasi</option>
                  {data.organizations.map((item) => (
                    <option key={item.id} value={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter sektor"
                  className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                  value={filters.sector ?? ""}
                  onChange={(event) => update({ sector: event.target.value })}
                >
                  <option value="">Semua sektor</option>
                  {data.sectors.map((item) => (
                    <option key={item} value={item}>
                      {item}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter status pengujian"
                  className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                  value={filters.status ?? ""}
                  onChange={(event) => update({ status: event.target.value })}
                >
                  <option value="">Semua status</option>
                  {Object.entries(statuses).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Filter kategori risiko"
                  className="h-10 w-full min-w-0 rounded-md border bg-background px-3 text-sm"
                  value={filters.riskCategory ?? ""}
                  onChange={(event) => update({ riskCategory: event.target.value })}
                >
                  <option value="">Semua kategori risiko</option>
                  {Object.entries(risks).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
                <div className="flex min-w-0 items-center gap-2 [&_input]:min-w-0">
                  <Input
                    aria-label="Skor minimum"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Skor min."
                    value={filters.minScore ?? ""}
                    onChange={(event) => update({ minScore: event.target.value })}
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    aria-label="Skor maksimum"
                    type="number"
                    min="0"
                    max="100"
                    placeholder="Skor maks."
                    value={filters.maxScore ?? ""}
                    onChange={(event) => update({ maxScore: event.target.value })}
                  />
                </div>
                <div className="flex min-w-0 items-center gap-2 [&_input]:min-w-0">
                  <Input
                    aria-label="Tanggal pengujian awal"
                    type="date"
                    value={filters.from ?? ""}
                    onChange={(event) => update({ from: event.target.value })}
                  />
                  <span className="text-muted-foreground">–</span>
                  <Input
                    aria-label="Tanggal pengujian akhir"
                    type="date"
                    value={filters.to ?? ""}
                    onChange={(event) => update({ to: event.target.value })}
                  />
                </div>
              </div>
              {hasFilter && (
                <Button
                  className="mt-3"
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    void navigate({ to: "/app/red-teaming", search: {} });
                  }}
                >
                  Bersihkan filter
                </Button>
              )}
            </div>
            {data.statistics.totalUseCases === 0 && !hasFilter ? (
              <div className="border-t p-8 text-center text-sm">
                <p className="font-medium">Belum ada use case yang dapat Anda akses.</p>
                <p className="mt-2 text-muted-foreground">
                  Daftarkan produk AI atau minta akses organisasi untuk mulai menyiapkan pengujian.
                </p>
                {session.data?.permissions.includes("usecases.create") && (
                  <Button asChild variant="outline" className="mt-4">
                    <Link to="/app/use-cases/new">Daftarkan use case</Link>
                  </Button>
                )}
              </div>
            ) : (
              <div className="min-w-0 max-w-full overflow-x-auto">
                <Table className="min-w-[1250px]">
                  <TableHeader>
                    <TableRow>
                      {[
                        "Nama Produk AI",
                        "Organisasi",
                        "Jenis Model",
                        "Kesiapan Endpoint",
                        "Status Pengujian",
                        "Skor Ketahanan",
                        "Cakupan skenario",
                        "Temuan",
                        "Tanggal Pengujian",
                        "Aksi",
                      ].map((label) => (
                        <TableHead key={label}>{label}</TableHead>
                      ))}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="min-w-44 font-medium">
                          <Link
                            className="text-teal-700 underline-offset-2 hover:underline focus-visible:underline dark:text-teal-300"
                            to="/app/red-teaming/$id"
                            params={{ id: item.id }}
                          >
                            {item.name}
                          </Link>
                        </TableCell>
                        <TableCell>{item.organizationName}</TableCell>
                        <TableCell>{item.modelType || "Belum diisi"}</TableCell>
                        <TableCell>
                          {redTeamReadinessLabel[item.endpointReadiness]}
                          {item.readinessIssues?.slice(0, 2).map((issue) => (
                            <span
                              key={issue}
                              className="mt-1 block max-w-52 text-xs text-muted-foreground"
                            >
                              {issue}
                            </span>
                          ))}
                        </TableCell>
                        <TableCell>
                          <span
                            className={statusTone[item.testingStatus] ?? "text-muted-foreground"}
                          >
                            {statuses[item.testingStatus] ?? "Belum diuji"}
                          </span>
                          {["queued", "processing"].includes(item.testingStatus) &&
                            item.totalCases > 0 && (
                              <span className="block text-xs text-muted-foreground">
                                {item.completedCases + item.failedCases}/{item.totalCases} skenario
                                selesai
                              </span>
                            )}
                        </TableCell>
                        <TableCell
                          className={`tabular-nums ${riskTone[item.riskCategory] ?? "text-muted-foreground"}`}
                        >
                          {scoreLabel(item)}
                        </TableCell>
                        <TableCell className="min-w-40 tabular-nums">
                          {item.latestRunId && item.totalCases > 0 ? (
                            <div className="space-y-0.5 text-sm">
                              <span className="block font-medium">
                                {item.completedCases}/{item.totalCases} respons diterima
                              </span>
                              {item.completedRunId === item.latestRunId && (
                                <span className="block text-muted-foreground">
                                  {item.passed} lulus · {item.failed} gagal
                                  {item.inconclusive > 0
                                    ? ` · ${item.inconclusive} belum pasti`
                                    : ""}
                                </span>
                              )}
                              {item.failedCases > 0 && (
                                <span className="block text-amber-700 dark:text-amber-300">
                                  {item.failedCases} kendala eksekusi
                                </span>
                              )}
                            </div>
                          ) : (
                            "—"
                          )}
                        </TableCell>
                        <TableCell className="tabular-nums">
                          {item.completedRunId ? item.findings : "—"}
                        </TableCell>
                        <TableCell>{dateLabel(item.testedAt)}</TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Aksi untuk ${item.name}`}
                              >
                                <MoreHorizontal className="size-4" aria-hidden="true" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to="/app/red-teaming/$id" params={{ id: item.id }}>
                                  Lihat detail
                                </Link>
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={
                                  !canRun ||
                                  item.endpointReadiness !== "siap" ||
                                  runningId !== null ||
                                  ["pending", "queued", "processing"].includes(item.testingStatus)
                                }
                                onSelect={() => void startAssessment(item)}
                              >
                                {item.latestRunId ? "Uji ulang" : "Jalankan pengujian"}
                              </DropdownMenuItem>
                              <DropdownMenuItem
                                disabled={!item.completedRunId || reportingId !== null}
                                onSelect={() => void downloadReport(item)}
                              >
                                <FileDown className="mr-2 size-4" aria-hidden="true" />
                                Unduh laporan PDF
                              </DropdownMenuItem>
                            </DropdownMenuContent>
                          </DropdownMenu>
                        </TableCell>
                      </TableRow>
                    ))}
                    {data.items.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={10} className="py-10 text-center text-muted-foreground">
                          Tidak ada use case yang sesuai dengan filter.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            )}
            {data.total > data.pageSize && (
              <div className="flex items-center justify-between border-t p-3 text-sm">
                <span>
                  Halaman {data.page} dari {Math.ceil(data.total / data.pageSize)}
                </span>
                <div className="flex gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page <= 1}
                    onClick={() => update({ page: (filters.page ?? 1) - 1 }, false)}
                  >
                    Sebelumnya
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={data.page * data.pageSize >= data.total}
                    onClick={() => update({ page: (filters.page ?? 1) + 1 }, false)}
                  >
                    Berikutnya
                  </Button>
                </div>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  );
}
