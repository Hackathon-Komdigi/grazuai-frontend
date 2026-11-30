import { useEffect, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FileDown,
  MoreHorizontal,
  RefreshCw,
  Search,
  ShieldCheck,
} from "lucide-react";
import { toast } from "sonner";
import { assessmentDashboardTableClass } from "@/components/grazu/assessment-dashboard-table";
import { EthicsDashboardAnalytics } from "@/components/grazu/ethics-dashboard-analytics";
import { EthicsScoreCharts } from "@/components/grazu/ethics-score-charts";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { useGrazuSession } from "@/lib/grazu-api";
import { selectDashboardScore } from "@/lib/ethics-dashboard-charts";
import {
  downloadEthicsReport,
  ethicsDisplayText,
  ethicsErrorMessage,
  ethicsRequestError,
  ethicsRunClass,
  ethicsRunLabel,
  formatEthicsDate,
  getEthicsOverview,
  getEthicsSyncJob,
  queueEthicsRun,
  retryEthicsRun,
  startEthicsSync,
  ethicsStageLabel,
  type EthicsOverviewFilters,
  type EthicsOverviewItem,
} from "@/lib/ethics-assessment-api";

type Filters = EthicsOverviewFilters & { product?: string; mode?: "manual" };

const statuses = [
  ["", "Semua Status"],
  ["not_assessed", "Belum Dinilai"],
  ["pending", "Menunggu Penilaian"],
  ["processing", "Sedang Diproses"],
  ["completed", "Selesai"],
  ["failed", "Gagal"],
  ["needs_review", "Memerlukan Tinjauan"],
] as const;

const syncStages = {
  preparing: "Menyiapkan sinkronisasi",
  inspecting: "Memeriksa data penilaian",
  validating: "Memvalidasi hasil penilaian",
  scoring: "Menghitung skor",
  refreshing: "Memperbarui statistik",
  completed: "Sinkronisasi selesai",
  failed: "Sinkronisasi gagal",
} as const;

export function EthicsOverviewDashboard({
  filters,
  onChange,
}: {
  filters: Filters;
  onChange: (update: Partial<Filters>) => void;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [syncJobId, setSyncJobId] = useState<string | null>(null);
  const syncKey = useRef<string | null>(null);
  const reportedJob = useRef<string | null>(null);
  const [searchText, setSearchText] = useState(filters.search ?? "");
  useEffect(() => setSearchText(filters.search ?? ""), [filters.search]);
  const overview = useQuery({
    queryKey: [
      "ethics-overview",
      session.data?.user.id,
      filters.page ?? 1,
      filters.product ?? "",
      filters.search ?? "",
      filters.organizationId ?? "",
      filters.sector ?? "",
      filters.status ?? "",
    ],
    queryFn: ({ signal }) => getEthicsOverview(filters, signal),
    enabled: session.isSuccess,
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.items.some((item) =>
        ["queued", "waiting_for_documents", "processing"].includes(item.latest?.status ?? ""),
      ) || (query.state.data?.statistics.processing ?? 0) > 0
        ? 5000
        : 30000,
  });
  const action = useMutation({
    mutationFn: (item: EthicsOverviewItem) =>
      item.latest?.status === "failed"
        ? retryEthicsRun(item.id, item.latest.id)
        : queueEthicsRun(item.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["ethics-overview", session.data?.user.id] });
    },
  });
  const report = useMutation({
    mutationFn: (item: EthicsOverviewItem) => downloadEthicsReport(item.id, item.reportRunId),
  });
  const canSync =
    session.data?.permissions.includes("usecases.update") &&
    session.data.roles?.some((role) => role === "admin" || role === "superadmin");
  const syncAction = useMutation({
    mutationFn: () => {
      syncKey.current ??= crypto.randomUUID();
      return startEthicsSync(syncKey.current, filters.organizationId);
    },
    onSuccess: (job) => setSyncJobId(job.jobId),
  });
  const syncStatus = useQuery({
    queryKey: ["ethics-sync", session.data?.user.id, syncJobId],
    queryFn: ({ signal }) => getEthicsSyncJob(syncJobId!, signal),
    enabled: Boolean(syncJobId && canSync),
    retry: false,
    refetchInterval: (query) =>
      query.state.data?.status === "queued" || query.state.data?.status === "processing"
        ? 1500
        : false,
  });
  useEffect(() => {
    const job = syncStatus.data;
    if (
      !job ||
      (job.status !== "completed" && job.status !== "failed") ||
      reportedJob.current === job.jobId
    )
      return;
    reportedJob.current = job.jobId;
    syncKey.current = null;
    if (job.status === "completed") {
      void client.invalidateQueries({ queryKey: ["ethics-overview", session.data?.user.id] });
      toast.success(
        `Sinkronisasi selesai: ${job.synchronizedRecords} penilaian difinalisasi, ${job.requiresReassessmentRecords} memerlukan penilaian ulang.`,
      );
    } else {
      toast.error(job.errorMessage || "Sinkronisasi gagal. Coba kembali.");
    }
  }, [client, session.data?.user.id, syncStatus.data]);
  const data = overview.data;
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 10)));
  const page = Math.min(filters.page ?? 1, totalPages);
  const header = (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="text-2xl font-semibold">Penilaian Etika AI</h1>
        <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
          Pantau hasil penilaian sembilan nilai etika, cakupan bukti, dan tindak lanjut untuk
          use case AI organisasi Anda.
        </p>
      </div>
      <Button
        type="button"
        className="shrink-0 self-start bg-emerald-700 text-white hover:bg-emerald-800 sm:self-end"
        disabled={
          !canSync ||
          syncAction.isPending ||
          syncStatus.data?.status === "queued" ||
          syncStatus.data?.status === "processing"
        }
        title={canSync ? "Sinkronkan hasil penilaian tersimpan" : "Aksi ini memerlukan izin administrator"}
        onClick={() => syncAction.mutate()}
      >
        <RefreshCw
          className={`mr-2 size-4 ${syncAction.isPending ? "animate-spin" : ""}`}
          aria-hidden="true"
        />
        Sync Data
      </Button>
    </header>
  );

  if (overview.isPending) {
    return (
      <div className="space-y-6">
        {header}
        <p role="status" className="rounded-md border bg-card p-6 text-sm">
          Memuat ringkasan penilaian etika…
        </p>
      </div>
    );
  }
  if (overview.isError) {
    return (
      <div className="space-y-6">
        {header}
        <div role="alert" className="rounded-md border bg-card p-6 text-sm">
          <p>{ethicsRequestError(overview.error)}</p>
          <Button className="mt-3" variant="outline" onClick={() => void overview.refetch()}>
            Coba lagi
          </Button>
        </div>
      </div>
    );
  }
  if (!data) return null;

  const summary = [
    { label: "Total Use Case", value: data.statistics.totalUseCases, icon: ShieldCheck },
    { label: "Selesai Dinilai", value: data.statistics.completed, icon: CheckCircle2 },
    { label: "Sedang Diproses", value: data.statistics.processing, icon: Clock3 },
    { label: "Memerlukan Tinjauan", value: data.statistics.needsReview, icon: AlertTriangle },
  ];
  const selectedScore = selectDashboardScore(data.scoreSummary);
  const scoreFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
  const measuredCriteriaCount = data.criteria.reduce(
    (sum, criterion) => sum + criterion.eligibleCount,
    0,
  );
  const scoreCardLabel =
    selectedScore.kind === "measured" ? "Rata-rata Kriteria Terukur" : "Rata-rata Skor Etika";
  const scoreCardValue =
    selectedScore.value === null
      ? "Belum tersedia"
      : `${scoreFormat.format(selectedScore.value)}/100`;
  const scoreCardNote =
    selectedScore.kind === "measured"
      ? `${measuredCriteriaCount} dari ${selectedScore.assessmentCount * 9} kriteria terukur · ${selectedScore.assessmentCount} penilaian; belum menjadi skor keseluruhan`
      : selectedScore.kind === "final"
        ? `${selectedScore.assessmentCount} penilaian dengan skor final${data.scoreSummary.averageProvisionalScore != null ? ` · Skor berbasis bukti ${scoreFormat.format(data.scoreSummary.averageProvisionalScore)}/100 dari ${data.scoreSummary.provisionalAssessmentCount ?? 0} penilaian` : ""}`
        : selectedScore.kind === "provisional"
          ? `${selectedScore.assessmentCount} penilaian dengan skor berdasarkan bukti yang tersedia`
          : `${data.scoreSummary.incompleteAssessmentCount} penilaian selesai belum memiliki skor keseluruhan`;
  return (
    <div className="space-y-6">
      {header}
      {(syncAction.isError || syncStatus.isError) && (
        <p
          role="alert"
          className="rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm"
        >
          {ethicsRequestError(syncAction.error ?? syncStatus.error)}
        </p>
      )}
      {syncStatus.data && (
        <section
          aria-label="Status sinkronisasi etika"
          aria-live="polite"
          className="rounded-md border bg-card p-4 text-sm"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-medium">{syncStages[syncStatus.data.stage]}</p>
            <p className="tabular-nums text-muted-foreground">
              {syncStatus.data.completedRecords} / {syncStatus.data.totalRecords} penilaian
              diperiksa
            </p>
          </div>
          <progress
            className="mt-3 h-2 w-full accent-emerald-700"
            value={
              syncStatus.data.status === "completed" && syncStatus.data.totalRecords === 0
                ? 1
                : syncStatus.data.completedRecords
            }
            max={Math.max(1, syncStatus.data.totalRecords)}
            aria-label="Kemajuan sinkronisasi etika"
          />
          {(syncStatus.data.status === "completed" || syncStatus.data.status === "failed") && (
            <p className="mt-2 text-muted-foreground">
              {syncStatus.data.synchronizedRecords} penilaian difinalisasi ·{" "}
              {syncStatus.data.requiresReassessmentRecords} memerlukan penilaian ulang ·{" "}
              {syncStatus.data.failedRecords} gagal
            </p>
          )}
          {syncStatus.data.details.length > 0 && (
            <ul className="mt-3 space-y-1 border-t pt-3 text-muted-foreground">
              {syncStatus.data.details.map((item) => (
                <li key={item.assessmentRunId}>
                  {item.productName}: {ethicsDisplayText(item.reason)}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
      <section
        aria-label="Statistik penilaian etika"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summary.map(({ label, value, icon: Icon }) => (
          <div key={label} className="min-h-36 rounded-md border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{label}</p>
              <Icon className="size-5 text-primary" aria-hidden="true" />
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p>
          </div>
        ))}
      </section>
      <section aria-label="Ringkasan skor etika" className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {[
          [scoreCardLabel, scoreCardValue, scoreCardNote],
          [
            "Cakupan Evidence",
            data.scoreSummary.averageEvidenceCoverage === null
              ? "—"
              : `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(data.scoreSummary.averageEvidenceCoverage)}%`,
            `${data.scoreSummary.coverageAssessmentCount} penilaian dengan data cakupan`,
          ],
          [
            "Penilaian dengan Skor",
            (data.scoreSummary.finalAssessmentCount ?? 0) + (data.scoreSummary.provisionalAssessmentCount ?? 0),
            `Dari ${data.statistics.completed} penilaian selesai pada data yang dipilih`,
          ],
          [
            "Kriteria Memerlukan Perhatian",
            data.scoreSummary.criteriaNeedingAttention,
            "Nilai dengan potensi masalah atau bukti belum cukup",
          ],
        ].map(([label, value, note]) => (
          <div key={label} className="rounded-md border bg-card p-4" title={String(note)}>
            <p className="text-xs text-muted-foreground">{label}</p>
            <p
              className={`mt-2 break-words font-semibold tabular-nums ${label === scoreCardLabel ? "text-lg sm:text-xl" : "text-2xl"}`}
            >
              {value}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </section>
      <EthicsScoreCharts data={data} />
      <EthicsDashboardAnalytics data={data} />

      <section className="rounded-md border bg-card">
        <div className="border-b p-5">
          <h2 className="text-base font-semibold">Use case dan penilaian</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Cari dan tinjau hasil penilaian terbaru.
          </p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <form
              className="relative"
              onSubmit={(event) => {
                event.preventDefault();
                onChange({ search: searchText.trim(), page: 1 });
              }}
            >
              <Search
                className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
                aria-hidden="true"
              />
              <Input
                aria-label="Cari nama produk AI"
                className="pl-9 pr-14"
                placeholder="Cari nama produk AI"
                value={searchText}
                onChange={(event) => setSearchText(event.target.value)}
              />
              <Button type="submit" size="sm" className="absolute right-1 top-1 h-8">
                Cari
              </Button>
            </form>
            <select
              aria-label="Filter organisasi"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.organizationId ?? ""}
              onChange={(event) => onChange({ organizationId: event.target.value, page: 1 })}
            >
              <option value="">Semua Organisasi</option>
              {data.organizations.map((org) => (
                <option key={org.id} value={org.id}>
                  {org.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter sektor"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.sector ?? ""}
              onChange={(event) => onChange({ sector: event.target.value, page: 1 })}
            >
              <option value="">Semua Sektor</option>
              {data.sectors.map((sector) => (
                <option key={sector} value={sector}>
                  {sector}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter status penilaian"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.status ?? ""}
              onChange={(event) => onChange({ status: event.target.value, page: 1 })}
            >
              {statuses.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </div>
          {(action.isError || report.isError) && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {ethicsRequestError(action.error ?? report.error)}
            </p>
          )}
        </div>
        {data.statistics.totalUseCases === 0 &&
        !filters.product &&
        !filters.search &&
        !filters.organizationId &&
        !filters.sector &&
        !filters.status ? (
          <div className="p-8 text-center text-sm">
            <p>
              {session.data?.organizations?.length === 0 &&
              !session.data.roles?.some((role) => role === "admin" || role === "superadmin")
                ? "Anda belum terdaftar pada organisasi. Hubungi admin organisasi untuk memperoleh akses."
                : "Belum ada use case AI yang dapat dinilai."}
            </p>
            {session.data?.permissions.includes("usecases.create") &&
            session.data.organizations?.length ? (
              <Button asChild className="mt-4">
                <Link to="/app/use-cases/new">Daftarkan Use Case AI</Link>
              </Button>
            ) : null}
          </div>
        ) : data.items.length === 0 ? (
          <p className="p-8 text-center text-sm text-muted-foreground">
            Tidak ada use case yang cocok dengan filter.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <Table className={`min-w-[800px] ${assessmentDashboardTableClass}`}>
              <TableHeader>
                <TableRow>
                  <TableHead>Nama Produk AI</TableHead>
                  <TableHead>Organisasi</TableHead>
                  <TableHead>Sektor</TableHead>
                  <TableHead>Status Penilaian</TableHead>
                  <TableHead>Temuan Etika</TableHead>
                  <TableHead>Tanggal Penilaian</TableHead>
                  <TableHead className="text-right">Aksi</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {data.items.map((item) => {
                  const busy = ["queued", "waiting_for_documents", "processing"].includes(
                    item.latest?.status ?? "",
                  );
                  return (
                    <TableRow key={item.id}>
                      <TableCell className="max-w-64 whitespace-normal break-words font-medium">
                        <Link
                          to="/app/ethics/$id"
                          params={{ id: item.id }}
                          className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          {item.title}
                        </Link>
                      </TableCell>
                      <TableCell>{item.organizationName}</TableCell>
                      <TableCell>{item.sector || "—"}</TableCell>
                      <TableCell>
                        <div className="flex flex-wrap gap-1.5">
                          <span
                            className={`status ${item.latest ? ethicsRunClass(item.latest.status) : "status-info"}`}
                          >
                            {item.latest ? ethicsRunLabel(item.latest.status) : "Belum Dinilai"}
                          </span>
                          {item.latest?.status === "completed" &&
                            item.latest.requiresHumanReview && (
                              <span className="status status-warning">Memerlukan tinjauan</span>
                            )}
                        </div>
                        {busy && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            {item.latest!.progressPercent}% · {ethicsStageLabel(item.latest!.stage)}
                          </p>
                        )}
                        {item.latest?.status === "failed" && (
                          <p className="mt-1 max-w-52 text-xs text-destructive">
                            {ethicsErrorMessage(item.latest.errorCode, "")}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        {item.latest?.status === "completed" ? item.latest.concernsCount : "—"}
                      </TableCell>
                      <TableCell>{formatEthicsDate(item.latest?.completedAt)}</TableCell>
                      <TableCell className="text-right">
                        <DropdownMenu>
                          <DropdownMenuTrigger asChild>
                            <Button
                              variant="ghost"
                              size="icon"
                              aria-label={`Aksi untuk ${item.title}`}
                            >
                              <MoreHorizontal className="size-4" />
                            </Button>
                          </DropdownMenuTrigger>
                          <DropdownMenuContent align="end">
                            <DropdownMenuItem asChild>
                              <Link to="/app/ethics/$id" params={{ id: item.id }}>
                                Lihat Penilaian
                              </Link>
                            </DropdownMenuItem>
                            {item.reportRunId && (
                              <DropdownMenuItem
                                disabled={report.isPending}
                                onSelect={() => report.mutate(item)}
                              >
                                <FileDown className="mr-2 size-4" />
                                Unduh PDF
                              </DropdownMenuItem>
                            )}
                            {item.canEdit && !busy && (
                              <DropdownMenuItem
                                disabled={action.isPending}
                                onSelect={() => action.mutate(item)}
                              >
                                {!item.latest ? "Jalankan Penilaian" : "Ulangi Penilaian"}
                              </DropdownMenuItem>
                            )}
                          </DropdownMenuContent>
                        </DropdownMenu>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        )}
        {data.items.length > 0 && data.statistics.notAssessed === data.statistics.totalUseCases && (
          <p role="status" className="border-t px-5 py-4 text-sm text-muted-foreground">
            Belum ada hasil penilaian etika untuk use case yang cocok dengan filter.
          </p>
        )}
        {data.total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t p-4 text-sm">
            <p className="text-muted-foreground">
              Menampilkan {data.items.length} dari {data.total} use case · Halaman {page} dari{" "}
              {totalPages}
            </p>
            <div className="flex gap-2">
              <Button
                variant="outline"
                disabled={page <= 1}
                onClick={() => onChange({ page: page - 1 })}
              >
                Sebelumnya
              </Button>
              <Button
                variant="outline"
                disabled={page >= totalPages}
                onClick={() => onChange({ page: page + 1 })}
              >
                Berikutnya
              </Button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
