import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { EthicsAssessmentResults } from "@/components/grazu/ethics-assessment-results";
import { AssessmentStartButton } from "@/components/grazu/assessment-start-button";
import { useGrazuSession } from "@/lib/grazu-api";
import {
  downloadEthicsReport,
  ethicsCounts,
  ethicsErrorMessage,
  ethicsRequestError,
  ethicsRunClass,
  ethicsRunLabel,
  ethicsStageLabel,
  formatEthicsDate,
  formatEthicsScore,
  getEthicsRun,
  getEthicsOverview,
  listEthicsRuns,
  queueEthicsRun,
  retryEthicsRun,
  type EthicsOverviewItem,
} from "@/lib/ethics-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

export function EthicsAssessmentTab({
  record,
  requestedRun,
}: {
  record: RegisteredUseCase;
  requestedRun?: string;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const id = record.id;
  const runs = useQuery({
    queryKey: ["ethics-runs", session.data?.user.id, id],
    queryFn: ({ signal }) => listEthicsRuns(id, signal),
    enabled: session.isSuccess && record.registrationStatus !== "draft",
    retry: false,
    refetchInterval: (query) =>
      ["queued", "waiting_for_documents", "processing"].includes(
        query.state.data?.runs[0]?.status ?? "",
      )
        ? 4000
        : false,
  });
  const latest = runs.data?.runs[0];
  const completed = runs.data?.runs.find((run) => run.status === "completed");
  const selected = requestedRun
    ? runs.data?.runs.find((run) => run.id === requestedRun)
    : latest?.status === "completed"
      ? latest
      : (completed ?? latest);
  const detail = useQuery({
    queryKey: ["ethics-run", session.data?.user.id, id, selected?.id],
    queryFn: ({ signal }) => getEthicsRun(id, selected!.id, signal),
    enabled: Boolean(selected),
    retry: false,
    refetchInterval: (query) =>
      ["queued", "waiting_for_documents", "processing"].includes(query.state.data?.status ?? "")
        ? 4000
        : false,
  });
  const scoreOverview = useQuery({
    queryKey: ["ethics-overview", session.data?.user.id, "product", id, selected?.id],
    queryFn: ({ signal }) => getEthicsOverview({ product: id }, signal),
    enabled: session.isSuccess && Boolean(selected?.status === "completed"),
    retry: false,
  });
  const overviewItem = scoreOverview.data?.items?.find((item) => item.id === id);
  const scoreProjection: EthicsOverviewItem["latest"] =
    overviewItem?.latest && overviewItem.latest.id === selected?.id ? overviewItem.latest : null;
  const action = useMutation({
    mutationFn: () =>
      latest?.status === "failed" ? retryEthicsRun(id, latest.id) : queueEthicsRun(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["organization-summary"] });
      await client.invalidateQueries({ queryKey: ["ethics-runs", session.data?.user.id, id] });
      await client.invalidateQueries({ queryKey: ["ethics-run", session.data?.user.id, id] });
      await client.invalidateQueries({ queryKey: ["ethics-overview", session.data?.user.id] });
    },
  });
  const report = useMutation({
    mutationFn: () => downloadEthicsReport(id, selected!.id),
  });

  if (record.registrationStatus === "draft") {
    return (
      <p className="rounded-md border bg-card p-5 text-sm">
        Kirim pengajuan sebelum menjalankan Penilaian AI.
      </p>
    );
  }
  if (runs.isPending) {
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm">
        Memuat status penilaian etika…
      </p>
    );
  }
  if (runs.isError) {
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        <p>{ethicsRequestError(runs.error)}</p>
        <Button className="mt-3" variant="outline" onClick={() => void runs.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  }

  const result = detail.data?.status === "completed" ? detail.data : undefined;
  const counts = result ? ethicsCounts(result.criteria) : undefined;
  const busy = latest && ["queued", "waiting_for_documents", "processing"].includes(latest.status);
  const platformAdmin = session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true;
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Penilaian AI</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Temuan awal dari data registrasi dan dokumen pendukung yang tersimpan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["registered", "approved"].includes(record.registrationStatus) && (record.canEdit || platformAdmin) && !busy && (
              <AssessmentStartButton
                name="Penilaian Etika"
                buttonLabel={latest ? "Jalankan Ulang Penilaian Etika" : "Jalankan Penilaian Etika"}
                pending={action.isPending}
                adminExempt={platformAdmin}
                onConfirm={() => action.mutate()}
              />
            )}
            {selected?.status === "completed" && (
              <Button variant="outline" onClick={() => report.mutate()} disabled={report.isPending}>
                {report.isPending ? "Menyiapkan PDF…" : "Unduh Laporan Etika AI"}
              </Button>
            )}
          </div>
        </div>
        {(action.isError || report.isError) && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {ethicsRequestError(action.error ?? report.error)}
          </p>
        )}
        <dl className="mt-5 grid gap-4 border-t pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Produk</dt>
            <dd className="mt-1 font-medium">{record.title}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Organisasi</dt>
            <dd className="mt-1 font-medium">{record.organizationName}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status penilaian</dt>
            <dd className="mt-1">
              <span className={`status ${latest ? ethicsRunClass(latest.status) : "status-info"}`}>
                {latest ? ethicsRunLabel(latest.status) : "Belum dinilai"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tanggal penilaian</dt>
            <dd className="mt-1 font-medium">{formatEthicsDate(selected?.completedAt)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Kriteria dievaluasi</dt>
            <dd className="mt-1 font-medium">{counts ? `${counts.evaluated} / 9` : "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Masalah etika</dt>
            <dd className="mt-1 font-medium">{counts?.concerns ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Kriteria perlu tinjauan</dt>
            <dd className="mt-1 font-medium">{counts?.needsReview ?? "—"}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tinjauan manusia</dt>
            <dd className="mt-1 font-medium">
              {(result?.scoring?.requiresHumanReview ??
              result?.structuredOutput?.requiresHumanReview)
                ? "Memerlukan tinjauan"
                : "—"}
            </dd>
          </div>
          <div className="sm:col-span-2 lg:col-span-3">
            <dt className="text-muted-foreground">Deskripsi produk</dt>
            <dd className="mt-1 whitespace-pre-line leading-6">
              {record.data?.description || "Belum diisi"}
            </dd>
          </div>
        </dl>
        {!latest && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Belum ada penilaian untuk use case ini.
          </p>
        )}
        {latest?.status === "failed" && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {ethicsErrorMessage(latest.errorCode, latest.errorMessage)}
          </p>
        )}
        {busy && (
          <div role="status" className="mt-4">
            <p className="mb-2 text-sm">{ethicsRunLabel(latest.status)}</p>
            <Progress value={latest.progressPercent} aria-label="Progres Penilaian Etika AI" />
            <p className="mt-1 text-xs text-muted-foreground">
              {latest.progressPercent}% · {ethicsStageLabel(latest.stage)}
            </p>
          </div>
        )}
      </section>
      {requestedRun && !selected && (
        <p role="alert" className="rounded-md border bg-card p-5 text-sm">
          Penilaian yang diminta tidak ditemukan dalam riwayat.
        </p>
      )}
      {selected && latest?.id !== selected.id && (
        <p role="status" className="rounded-md border bg-card p-4 text-sm">
          Hasil di bawah berasal dari penilaian tersimpan{" "}
          {formatEthicsDate(selected.completedAt ?? selected.createdAt)}. Status di atas menunjukkan
          proses terbaru.
        </p>
      )}
      {selected && detail.isPending && (
        <p role="status" className="text-sm">
          Memuat hasil penilaian tersimpan…
        </p>
      )}
      {selected && detail.isError && (
        <div role="alert" className="rounded-md border bg-card p-5 text-sm">
          <p>{ethicsRequestError(detail.error)}</p>
          <Button className="mt-3" variant="outline" onClick={() => void detail.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {result && (
        <EthicsAssessmentResults
          detail={result}
          record={record}
          scoreProjection={scoreProjection}
        />
      )}
      {runs.data.runs.length > 0 && (
        <section className="rounded-md border bg-card p-5">
          <h3 className="font-semibold">Riwayat penilaian</h3>
          <ul className="mt-3 divide-y text-sm">
            {runs.data.runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-start justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="font-medium">
                    {formatEthicsDate(run.completedAt ?? run.createdAt)} ·{" "}
                    {ethicsRunLabel(run.status)}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Model:{" "}
                    {run.modelConfigurationId
                      ? `${run.modelConfigurationId} (revisi ${run.modelRevision ?? "—"})`
                      : "Belum ditetapkan"}{" "}
                    · Penetapan model: {run.assignmentRevision ?? "—"} · Versi kriteria:{" "}
                    {run.configurationVersion || "Belum ditetapkan"}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Rubrik: {run.rubricVersion ? `v${run.rubricVersion}` : "Belum diterapkan"}
                    {" · "}Skor:{" "}
                    {run.overallScore === null || run.overallScore === undefined
                      ? "Belum dapat ditentukan"
                      : `${formatEthicsScore(run.overallScore)}/100`}
                    {" · "}Cakupan bukti:{" "}
                    {run.evidenceCoverage === null || run.evidenceCoverage === undefined
                      ? "Belum tersedia"
                      : `${formatEthicsScore(run.evidenceCoverage)}%`}
                    {" · "}Tinjauan manusia:{" "}
                    {run.requiresHumanReview ? "Diperlukan" : "Tidak ditandai"}
                  </p>
                  {run.executiveSummary && (
                    <p className="mt-2 line-clamp-2 text-sm">{run.executiveSummary}</p>
                  )}
                  {run.status === "completed" && (
                    <p className="mt-1 text-xs text-muted-foreground">
                      {run.criteriaCount ?? "—"} kriteria · {run.concernsCount ?? "—"} masalah etika
                      · {run.needsReviewCount ?? "—"} perlu tinjauan
                    </p>
                  )}
                </div>
                <Link
                  className="inline-flex min-h-10 items-center text-primary underline focus-visible:ring-2 focus-visible:ring-primary"
                  to="/app/ethics/$id"
                  params={{ id }}
                  search={{ run: run.id }}
                >
                  Lihat penilaian
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
