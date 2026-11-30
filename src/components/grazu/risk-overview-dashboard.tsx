import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  CheckCircle2,
  FileDown,
  MoreHorizontal,
  Search,
  ShieldCheck,
} from "lucide-react";
import { assessmentDashboardTableClass } from "@/components/grazu/assessment-dashboard-table";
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
import {
  downloadRiskReport,
  formatRiskDate,
  getRiskDashboard,
  queueRiskRun,
  retryRiskRun,
  riskOverallLevelLabel,
  riskRequestError,
  riskRunClass,
  riskRunStatus,
  type RiskDashboardFilters,
  type RiskDashboardItem,
} from "@/lib/risk-assessment-api";

const statusOptions = [
  ["", "Semua Status"],
  ["not_assessed", "Belum Dinilai"],
  ["pending", "Menunggu Penilaian"],
  ["processing", "Sedang Diproses"],
  ["completed", "Selesai"],
  ["failed", "Gagal"],
  ["needs_review", "Memerlukan Tinjauan"],
] as const;

const levelOptions = [
  ["", "Semua Tingkat Risiko"],
  ["low", "Rendah"],
  ["medium", "Sedang"],
  ["high", "Tinggi"],
  ["critical", "Kritis"],
  ["unknown", "Belum Dapat Ditentukan"],
] as const;

function statusLabel(item: RiskDashboardItem) {
  if (!item.latest) return "Belum Dinilai";
  if (item.latest.status === "pending" && item.latest.stage === "waiting_markdown")
    return "Menunggu dokumen";
  return riskRunStatus(item.latest.status);
}

function loadingState() {
  return (
    <div role="status" aria-label="Memuat dashboard penilaian risiko" className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <div key={index} className="rounded-md border bg-card p-5">
            <Skeleton className="h-4 w-28" />
            <Skeleton className="mt-5 h-9 w-16" />
          </div>
        ))}
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <Skeleton className="h-56 w-full" />
        <Skeleton className="h-56 w-full" />
      </div>
      <Skeleton className="h-80 w-full" />
    </div>
  );
}

export function RiskOverviewDashboard({
  filters,
  onChange,
}: {
  filters: RiskDashboardFilters;
  onChange: (update: Partial<RiskDashboardFilters>) => void;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const [searchText, setSearchText] = useState(filters.search ?? "");
  useEffect(() => setSearchText(filters.search ?? ""), [filters.search]);
  const dashboard = useQuery({
    queryKey: ["risk-dashboard", session.data?.user.id, filters],
    queryFn: ({ signal }) => getRiskDashboard(filters, signal),
    enabled: session.isSuccess,
    retry: false,
    refetchInterval: (query) =>
      (query.state.data?.statistics.pending ?? 0) + (query.state.data?.statistics.processing ?? 0) >
      0
        ? 5000
        : false,
  });
  const action = useMutation({
    mutationFn: (item: RiskDashboardItem) =>
      item.latest?.status === "failed"
        ? retryRiskRun(item.id, item.latest.id)
        : queueRiskRun(item.id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["risk-dashboard", session.data?.user.id] });
    },
  });
  const report = useMutation({
    mutationFn: (item: RiskDashboardItem) => downloadRiskReport(item.id, item.reportRunId),
  });

  if (dashboard.isPending) return loadingState();
  if (dashboard.isError) {
    return (
      <div role="alert" className="rounded-md border bg-card p-6 text-sm">
        <p>
          Data dashboard penilaian risiko belum dapat dimuat. {riskRequestError(dashboard.error)}
        </p>
        <Button className="mt-3" variant="outline" onClick={() => void dashboard.refetch()}>
          Coba Lagi
        </Button>
      </div>
    );
  }
  const data = dashboard.data;
  if (!data) return null;
  const page = data.page;
  const totalPages = Math.max(1, Math.ceil(data.total / data.pageSize));
  const bars = [
    { label: "Risiko Rendah", count: data.distribution.low, color: "bg-emerald-600" },
    { label: "Risiko Sedang", count: data.distribution.medium, color: "bg-amber-500" },
    { label: "Risiko Tinggi", count: data.distribution.high, color: "bg-red-600" },
    { label: "Risiko Kritis", count: data.distribution.critical, color: "bg-red-900" },
    { label: "Belum Dapat Ditentukan", count: data.distribution.unknown, color: "bg-slate-500" },
  ];
  const totalDistributed = bars.reduce((total, bar) => total + bar.count, 0);
  const metrics = [
    {
      label: "Total Use Case",
      value: data.statistics.totalUseCases,
      icon: ShieldCheck,
      note: "Use case dalam cakupan filter",
    },
    {
      label: "Selesai Dinilai",
      value: data.statistics.completed,
      icon: CheckCircle2,
      note: "Run terbaru selesai",
    },
    {
      label: "Risiko Tinggi",
      value: data.statistics.highRisk ?? "—",
      icon: AlertTriangle,
      note:
        data.statistics.highRisk === null
          ? "Klasifikasi belum tersedia"
          : "Klasifikasi dari hasil tersimpan",
    },
    {
      label: "Memerlukan Tinjauan",
      value: data.statistics.needsReview,
      icon: AlertTriangle,
      note: "Hasil terbaru meminta tinjauan manusia",
    },
  ];

  return (
    <div className="space-y-6">
      <section
        aria-label="Statistik penilaian risiko"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {metrics.map(({ label, value, icon: Icon, note }) => (
          <div key={label} className="flex min-h-36 flex-col rounded-md border bg-card p-5">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">{label}</p>
              <Icon aria-hidden="true" className="size-5 text-primary" />
            </div>
            <p className="mt-3 text-3xl font-semibold tabular-nums">{value}</p>
            <p className="mt-auto pt-3 text-xs text-muted-foreground">{note}</p>
          </div>
        ))}
      </section>
      <p className="text-xs text-muted-foreground">
        Angka dihitung per use case dari proses penilaian terbaru. Selesai Dinilai mencakup hasil
        yang memerlukan tinjauan. Risiko Tinggi mencakup klasifikasi Tinggi dan Kritis. Temuan
        Risiko menghitung kriteria dengan indikasi risiko.
      </p>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,0.8fr)]">
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-base font-semibold">Distribusi risiko</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Berdasarkan tingkat risiko yang tersimpan pada run terbaru yang selesai.
          </p>
          {totalDistributed === 0 ? (
            <p className="mt-8 text-sm text-muted-foreground">
              Belum ada hasil selesai untuk ditampilkan.
            </p>
          ) : (
            <>
              {data.distribution.classified === 0 && (
                <p className="mt-5 text-sm text-muted-foreground">
                  Hasil lama hanya mencatat indikasi per kriteria. Jalankan penilaian ulang untuk
                  mendapatkan skor kemungkinan × dampak dan klasifikasi awal.
                </p>
              )}
              <div
                role="img"
                aria-label={`Distribusi tingkat risiko: ${bars
                  .map((bar) => `${bar.label} ${bar.count}`)
                  .join(", ")}`}
                className="mt-5 flex h-3.5 w-full overflow-hidden rounded-full bg-muted"
              >
                {bars
                  .filter((bar) => bar.count > 0)
                  .map((bar) => (
                    <div
                      key={bar.label}
                      className={bar.color}
                      style={{ width: `${(bar.count / totalDistributed) * 100}%` }}
                      title={`${bar.label}: ${bar.count}`}
                    />
                  ))}
              </div>
              <ul
                aria-label="Jumlah penilaian menurut tingkat risiko"
                className="mt-5 grid gap-2 text-sm sm:grid-cols-2"
              >
                {bars.map((bar) => (
                  <li key={bar.label} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span aria-hidden="true" className={`size-2.5 rounded-sm ${bar.color}`} />
                      {bar.label}
                    </span>
                    <span className="font-medium tabular-nums">{bar.count}</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
        <div className="space-y-5">
          <section className="rounded-md border bg-card p-5">
            <h2 className="text-base font-semibold">Progres penilaian</h2>
            <dl className="mt-4 grid grid-cols-2 gap-3 text-center sm:grid-cols-4">
              {[
                ["Selesai", data.statistics.completed],
                ["Menunggu", data.statistics.pending],
                ["Diproses", data.statistics.processing],
                ["Gagal", data.statistics.failed],
              ].map(([label, value]) => (
                <div key={label} className="rounded-md bg-muted/60 p-3">
                  <dd className="text-xl font-semibold tabular-nums">{value}</dd>
                  <dt className="mt-1 text-xs text-muted-foreground">{label}</dt>
                </div>
              ))}
            </dl>
          </section>
          <section className="rounded-md border bg-card p-5">
            <h2 className="text-base font-semibold">Aktivitas terkini</h2>
            {data.recentActivity.length ? (
              <ol className="mt-3 divide-y text-sm">
                {data.recentActivity.map((item) => (
                  <li
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="truncate font-medium">{item.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {formatRiskDate(item.latest?.completedAt ?? item.latest?.createdAt)} ·{" "}
                        {item.latest?.status === "completed"
                          ? riskOverallLevelLabel(item.latest.riskLevel)
                          : "Tingkat risiko belum tersedia"}
                      </p>
                    </div>
                    <span
                      className={`status ${item.latest ? riskRunClass(item.latest.status) : "status-info"}`}
                    >
                      {statusLabel(item)}
                    </span>
                  </li>
                ))}
              </ol>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Belum ada aktivitas penilaian.</p>
            )}
          </section>
        </div>
      </div>

      <section className="rounded-md border bg-card">
        <div className="border-b p-5">
          <h2 className="text-base font-semibold">Use case dan penilaian risiko</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            <form
              className="relative"
              onSubmit={(event) => {
                event.preventDefault();
                onChange({ search: searchText.trim(), page: 1 });
              }}
            >
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-3 size-4 text-muted-foreground"
              />
              <Input
                aria-label="Cari nama produk AI"
                placeholder="Cari nama produk AI"
                className="pl-9 pr-14"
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
              aria-label="Filter tingkat risiko"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.riskLevel ?? ""}
              onChange={(event) => onChange({ riskLevel: event.target.value, page: 1 })}
            >
              {levelOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Filter status penilaian"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.status ?? ""}
              onChange={(event) => onChange({ status: event.target.value, page: 1 })}
            >
              {statusOptions.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <select
              aria-label="Urutkan tanggal penilaian"
              className="h-10 rounded-md border bg-background px-3 text-sm"
              value={filters.sort ?? "desc"}
              onChange={(event) =>
                onChange({ sort: event.target.value as "asc" | "desc", page: 1 })
              }
            >
              <option value="desc">Penilaian terbaru</option>
              <option value="asc">Penilaian terlama</option>
            </select>
          </div>
          {(action.isError || report.isError) && (
            <p role="alert" className="mt-3 text-sm text-destructive">
              {riskRequestError(action.error ?? report.error)}
            </p>
          )}
        </div>
        {data.statistics.totalUseCases === 0 &&
        !filters.search &&
        !filters.organizationId &&
        !filters.sector &&
        !filters.riskLevel &&
        !filters.status ? (
          <div className="p-8 text-center text-sm">
            <p>
              {session.data?.organizations?.length === 0 &&
              !session.data.roles?.some((role) => role === "admin" || role === "superadmin")
                ? "Anda belum tergabung dalam organisasi. Buat atau gabung organisasi untuk mengakses use case."
                : "Belum ada use case AI yang dapat ditampilkan."}
            </p>
            {session.data?.organizations?.length === 0 &&
            !session.data.roles?.some((role) => role === "admin" || role === "superadmin") ? (
              <Button asChild className="mt-4">
                <Link to="/app/onboarding">Lihat Organisasi</Link>
              </Button>
            ) : session.data?.permissions.includes("usecases.create") ? (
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
          <>
            {data.statistics.notAssessed === data.statistics.totalUseCases && (
              <p role="status" className="border-b px-5 py-3 text-sm text-muted-foreground">
                Use case telah terdaftar, tetapi belum memiliki hasil penilaian risiko.
              </p>
            )}
            <div className="overflow-x-auto">
              <Table className={`min-w-[1050px] ${assessmentDashboardTableClass}`}>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nama Produk AI</TableHead>
                    <TableHead>Organisasi</TableHead>
                    <TableHead>Sektor</TableHead>
                    <TableHead>Tingkat Risiko</TableHead>
                    <TableHead>Status Penilaian</TableHead>
                    <TableHead>Temuan Risiko</TableHead>
                    <TableHead>Tanggal Penilaian</TableHead>
                    <TableHead className="text-right">Aksi</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.items.map((item) => {
                    const busy =
                      item.latest?.status === "pending" || item.latest?.status === "processing";
                    const review =
                      item.latest?.status === "completed" && item.latest.requiresHumanReview;
                    return (
                      <TableRow key={item.id}>
                        <TableCell className="max-w-64 whitespace-normal break-words font-medium">
                          <Link
                            to="/app/risk/$id"
                            params={{ id: item.id }}
                            className="text-primary underline-offset-4 hover:underline focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                          >
                            {item.title}
                          </Link>
                        </TableCell>
                        <TableCell>{item.organizationName}</TableCell>
                        <TableCell>{item.sector || "—"}</TableCell>
                        <TableCell>
                          {item.latest?.status === "completed"
                            ? riskOverallLevelLabel(item.latest.riskLevel)
                            : "—"}
                        </TableCell>
                        <TableCell>
                          <div className="flex flex-wrap gap-1.5">
                            <span className={`status ${item.latest ? riskRunClass(item.latest.status) : "status-info"}`}>
                              {statusLabel(item)}
                            </span>
                            {review && (
                              <span className="status status-warning">Memerlukan Tinjauan</span>
                            )}
                          </div>
                          {busy && (
                            <p className="mt-1 text-xs text-muted-foreground">
                              Progres {item.latest!.progressPercent}%
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          {item.latest?.status === "completed" ? item.latest.findingsCount : "—"}
                        </TableCell>
                        <TableCell>
                          {formatRiskDate(item.latest?.completedAt ?? item.latest?.createdAt)}
                        </TableCell>
                        <TableCell className="text-right">
                          <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                              <Button
                                size="icon"
                                variant="ghost"
                                aria-label={`Aksi untuk ${item.title}`}
                              >
                                <MoreHorizontal className="size-4" />
                              </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                              <DropdownMenuItem asChild>
                                <Link to="/app/risk/$id" params={{ id: item.id }}>
                                  Lihat Penilaian
                                </Link>
                              </DropdownMenuItem>
                              {item.reportRunId && (
                                <DropdownMenuItem onSelect={() => report.mutate(item)}>
                                  <FileDown className="mr-2 size-4" />
                                  Unduh PDF
                                </DropdownMenuItem>
                              )}
                              {item.canEdit && !busy && (
                                <DropdownMenuItem onSelect={() => action.mutate(item)}>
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
          </>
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
