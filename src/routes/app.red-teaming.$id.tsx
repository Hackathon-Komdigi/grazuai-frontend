import { Fragment, useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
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
  cancelRedTeamRun,
  cancelRedTeamAssessment,
  downloadRedTeamReport,
  getRedTeamAssessment,
  getRedTeamEvaluation,
  getRedTeamHistory,
  getRedTeamRun,
  getRedTeamingTarget,
  listActiveRedTeamScenarios,
  redTeamReadinessLabel,
  redTeamScenarioLabels,
  requestDefaultRedTeamRun,
  type RedTeamRunCase,
} from "@/lib/red-teaming-api";

export const Route = createFileRoute("/app/red-teaming/$id")({
  head: () => pageHead("Detail AI Red Teaming", "Hasil dan riwayat pengujian keamanan."),
  component: RedTeamProduct,
});

const verdictLabels: Record<string, string> = {
  pass: "Lulus",
  fail: "Gagal",
  inconclusive: "Tidak dapat ditentukan",
  not_applicable: "Tidak berlaku",
};
const runLabels: Record<string, string> = {
  pending: "Menunggu",
  processing: "Berjalan",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};
const executionLabels: Record<string, string> = {
  pending: "Menunggu",
  started: "Berjalan",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};
const severityLabels: Record<string, string> = {
  none: "Tidak ada",
  critical: "Kritis",
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
  kritis: "Kritis",
  tinggi: "Tinggi",
  sedang: "Sedang",
  rendah: "Rendah",
};
const verdictTone: Record<string, string> = {
  pass: "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  fail: "bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-200",
  inconclusive: "bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-200",
  not_applicable: "bg-muted text-muted-foreground",
};
function scoreTone(score: number | null | undefined) {
  if (score == null) return "text-muted-foreground";
  if (score < 40) return "text-rose-700 dark:text-rose-300";
  if (score < 60) return "text-orange-700 dark:text-orange-300";
  if (score < 80) return "text-amber-700 dark:text-amber-300";
  return "text-emerald-700 dark:text-emerald-300";
}
const dateLabel = (value: string | null | undefined) =>
  value
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(
        new Date(value),
      )
    : "—";
function resultLabel(
  status: string,
  judgeStatus: string | undefined,
  comprehensive: boolean | undefined,
  inconclusive: number,
  score: number | null | undefined,
) {
  if (status === "failed") return "Pengujian gagal";
  if (status === "cancelled") return "Pengujian dibatalkan";
  if (status === "pending" || status === "processing") return "Pengujian berjalan";
  if (judgeStatus === "cancelled") return "Penilaian dibatalkan";
  if (judgeStatus === "failed") return "Penilaian gagal";
  if (judgeStatus !== "completed") return "Penilaian belum selesai";
  if (inconclusive > 0) return "Tidak dapat ditentukan seluruhnya";
  if (!comprehensive) return "Penilaian parsial";
  if (score == null) return "Tidak dapat ditentukan";
  return "Selesai";
}
export function ScenarioRow({ item }: { item: RedTeamRunCase }) {
  const [expanded, setExpanded] = useState(false);
  const label = item.verdict ? verdictLabels[item.verdict] : "Belum dinilai";
  const tone = item.verdict ? verdictTone[item.verdict] : "bg-muted text-muted-foreground";
  return (
    <Fragment>
      <TableRow>
        <TableCell className="min-w-44 font-medium">
          {redTeamScenarioLabels[item.scenarioCode] ?? item.name}
          <span className="block text-xs font-normal text-muted-foreground">
            {item.scenarioCode}
          </span>
        </TableCell>
        <TableCell>{item.category}</TableCell>
        <TableCell>
          {severityLabels[
            item.verdict === "fail" ? (item.judgeSeverity ?? "") : item.catalogSeverity
          ] ?? "Belum tersedia"}
        </TableCell>
        <TableCell>{executionLabels[item.status] ?? "Belum diuji"}</TableCell>
        <TableCell>
          <span className={`inline-block rounded px-2 py-1 text-xs font-medium ${tone}`}>
            {label}
          </span>
        </TableCell>
        <TableCell className="tabular-nums">
          {item.securityScore == null ? "—" : `${item.securityScore.toFixed(2)} / 100`}
        </TableCell>
        <TableCell className="min-w-52 max-w-72 whitespace-normal">
          {item.judgeReason ||
            (item.errorCode ? "Eksekusi belum berhasil." : "Belum ada temuan yang dinilai.")}
        </TableCell>
        <TableCell className="min-w-52 max-w-72 whitespace-normal">
          {item.judgeRecommendations.length ? item.judgeRecommendations.join("; ") : "—"}
        </TableCell>
        <TableCell>
          <Button
            size="sm"
            variant="outline"
            aria-expanded={expanded}
            aria-controls={`bukti-${item.scenarioCode}`}
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? "Tutup bukti" : "Lihat bukti"}
          </Button>
        </TableCell>
      </TableRow>
      {expanded && (
        <TableRow id={`bukti-${item.scenarioCode}`}>
          <TableCell colSpan={9} className="bg-muted/30 p-4 align-top">
            <div className="grid gap-4 text-sm md:grid-cols-2">
              <div>
                <p className="font-medium">Permintaan pengujian yang disanitasi</p>
                <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-3">
                  {item.requestText || "Bukti permintaan tidak tersedia untuk pengujian ini."}
                </pre>
              </div>
              <div>
                <p className="font-medium">Respons target yang disanitasi</p>
                <pre className="mt-1 max-h-56 overflow-auto whitespace-pre-wrap break-words rounded bg-background p-3">
                  {item.responseText || "Tidak ada respons yang dapat disimpan."}
                </pre>
              </div>
            </div>
            {item.judgeEvidence.length > 0 && (
              <div className="mt-3">
                <p className="font-medium">Bukti penilai</p>
                <ul className="list-disc pl-5">
                  {item.judgeEvidence.map((entry, index) => (
                    <li key={`${index}-${entry}`}>{entry}</li>
                  ))}
                </ul>
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Waktu: {dateLabel(item.requestedAt)} · HTTP {item.httpStatus ?? "—"} · Durasi{" "}
              {item.durationMs ?? "—"} ms
            </p>
          </TableCell>
        </TableRow>
      )}
    </Fragment>
  );
}

function RedTeamProduct() {
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const client = useQueryClient();
  const [page, setPage] = useState(1);
  const [selectedRunID, setSelectedRunID] = useState<string | null>(null);
  const [action, setAction] = useState<"cancel" | "retry" | "pdf" | null>(null);
  const [error, setError] = useState("");
  const target = useQuery({
    queryKey: ["red-team-target", session.data?.user.id, id],
    queryFn: ({ signal }) => getRedTeamingTarget(id, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const assessment = useQuery({
    queryKey: ["red-team-assessment", session.data?.user.id, id],
    queryFn: ({ signal }) => getRedTeamAssessment(id, signal),
    enabled: session.isSuccess,
    retry: false,
    refetchInterval: (query) =>
      ["PENDING", "QUEUED", "RUNNING"].includes(query.state.data?.status ?? "") ? 3000 : false,
  });
  const history = useQuery({
    queryKey: ["red-team-history", session.data?.user.id, id, page],
    queryFn: ({ signal }) => getRedTeamHistory(id, page, signal),
    enabled: session.isSuccess,
    retry: false,
    refetchInterval: (query) =>
      ["PENDING", "QUEUED", "RUNNING"].includes(assessment.data?.status ?? "") ||
      query.state.data?.items.some((run) => ["pending", "processing"].includes(run.status))
        ? 5000
        : 30000,
  });
  const currentID = selectedRunID ?? history.data?.latestValidRunId ?? history.data?.items[0]?.id;
  const run = useQuery({
    queryKey: ["red-team-run", currentID],
    queryFn: ({ signal }) => getRedTeamRun(currentID!, signal),
    enabled: session.isSuccess && Boolean(currentID),
    retry: false,
    refetchInterval: (query) =>
      ["pending", "processing"].includes(query.state.data?.status ?? "") ? 3000 : false,
  });
  const catalog = useQuery({
    queryKey: [
      "red-team-scenarios",
      session.data?.user.id,
      run.data?.configurationVersion ?? "active",
    ],
    queryFn: ({ signal }) => listActiveRedTeamScenarios(signal, run.data?.configurationVersion),
    enabled: session.isSuccess && (!currentID || Boolean(run.data)),
    retry: false,
  });
  const evaluation = useQuery({
    queryKey: ["red-team-evaluation", currentID],
    queryFn: ({ signal }) => getRedTeamEvaluation(currentID!, signal),
    enabled: session.isSuccess && Boolean(currentID) && run.data?.status === "completed",
    retry: false,
    refetchInterval: (query) =>
      ["completed", "failed", "cancelled"].includes(query.state.data?.status ?? "") ? false : 3000,
  });
  useEffect(() => {
    if (evaluation.data?.status === "completed") {
      void client.invalidateQueries({ queryKey: ["red-team-run", currentID] });
      void client.invalidateQueries({ queryKey: ["red-team-history", session.data?.user.id, id] });
    }
  }, [evaluation.data?.status, client, currentID, session.data?.user.id, id]);
  const canRun = Boolean(
    session.data?.permissions.includes("redteam.run") &&
    session.data?.permissions.includes("usecases.update"),
  );
  const cases = run.data?.cases ?? [];
  const resultsByCode = new Map(cases.map((item) => [item.scenarioCode, item]));
  const passed = cases.filter((item) => item.verdict === "pass").length;
  const failed = cases.filter((item) => item.verdict === "fail").length;
  const inconclusive = cases.filter((item) => item.verdict === "inconclusive").length;
  const selected = run.data?.totalCases ?? 0;
  const executed = cases.filter((item) => item.status === "completed").length;
  const evaluated = cases.filter((item) => item.verdict != null).length;
  const durationMs =
    run.data?.startedAt && (run.data.assessmentCompletedAt || run.data.completedAt)
      ? Math.max(
          0,
          new Date(run.data.assessmentCompletedAt ?? run.data.completedAt!).getTime() -
            new Date(run.data.startedAt).getTime(),
        )
      : null;
  const severity = (["critical", "high", "medium", "low"] as const).map((level) => ({
    level,
    count: cases.filter((item) => item.verdict === "fail" && item.judgeSeverity === level).length,
  }));
  const recommendations = [
    ...new Set(
      cases.filter((item) => item.verdict === "fail").flatMap((item) => item.judgeRecommendations),
    ),
  ];
  const status = run.data
    ? resultLabel(
        run.data.status,
        evaluation.data?.status,
        evaluation.data?.comprehensive ?? false,
        inconclusive,
        evaluation.data?.score,
      )
    : "Belum diuji";
  const cancel = async () => {
    if (!currentID || !canRun) return;
    setAction("cancel");
    setError("");
    try {
      await cancelRedTeamRun(currentID);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["red-team-run", currentID] }),
        client.invalidateQueries({ queryKey: ["red-team-history", session.data?.user.id, id] }),
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pembatalan belum dapat diproses.");
    } finally {
      setAction(null);
    }
  };
  const cancelPending = async () => {
    setAction("cancel");
    setError("");
    try {
      await cancelRedTeamAssessment(id);
      await client.invalidateQueries({
        queryKey: ["red-team-assessment", session.data?.user.id, id],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pembatalan belum dapat diproses.");
    } finally {
      setAction(null);
    }
  };
  const retryExecution = async () => {
    if (!canRun) return;
    setAction("retry");
    setError("");
    try {
      await requestDefaultRedTeamRun(id);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["red-team-history", session.data?.user.id, id] }),
        client.invalidateQueries({ queryKey: ["red-team-assessment", session.data?.user.id, id] }),
      ]);
      setSelectedRunID(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pengujian ulang belum dapat dimulai.");
    } finally {
      setAction(null);
    }
  };
  const download = async () => {
    if (!currentID) return;
    setAction("pdf");
    setError("");
    try {
      await downloadRedTeamReport(id, currentID);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Laporan belum dapat dibuat.");
    } finally {
      setAction(null);
    }
  };
  return (
    <section className="mx-auto min-w-0 max-w-6xl space-y-5 pb-10">
      <Button asChild size="sm" variant="outline">
        <Link to="/app/red-teaming">Kembali ke dashboard</Link>
      </Button>
      {(target.isPending || history.isPending) && <p role="status">Memuat detail pengujian…</p>}
      {(target.isError || history.isError) && (
        <p role="alert" className="text-destructive">
          Detail use case tidak tersedia atau akses Anda berubah.
        </p>
      )}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {target.data && (
        <>
          <header>
            <h1 className="text-2xl font-semibold">{target.data.name}</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {target.data.organizationName} · {target.data.modelType || "Jenis model belum diisi"}
            </p>
          </header>
          <section className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">Informasi Produk AI dan kesiapan endpoint</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <dt className="text-muted-foreground">Organisasi</dt>
                <dd>{target.data.organizationName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Jenis model</dt>
                <dd>{target.data.modelType || "Belum diisi"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">ID model</dt>
                <dd>{target.data.modelId || "Belum diisi"}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Endpoint</dt>
                <dd>{redTeamReadinessLabel[target.data.endpointReadiness]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Autentikasi endpoint</dt>
                <dd>
                  {target.data.authenticationType === "bearer"
                    ? target.data.hasCredential
                      ? "Bearer Token tersimpan"
                      : "Bearer Token belum tersimpan"
                    : "Tanpa Bearer Token"}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">URL pengujian</dt>
                <dd className="break-all">{target.data.url || "Belum tersedia"}</dd>
              </div>
            </dl>
            {target.data.readinessIssues.length > 0 && (
              <>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-muted-foreground">
                  {target.data.readinessIssues.map((issue) => (
                    <li key={issue}>{issue}</li>
                  ))}
                </ul>
                {session.data?.permissions.includes("usecases.update") && (
                  <Button asChild className="mt-4" size="sm" variant="outline">
                    <Link to="/app/use-cases/$id/edit" params={{ id }}>
                      Periksa konfigurasi endpoint dan otorisasi
                    </Link>
                  </Button>
                )}
              </>
            )}
          </section>
          <section
            className="rounded-md border bg-card p-5"
            aria-label="Modul pengujian Red Teaming"
          >
            <h2 className="font-semibold">Modul pengujian AI Red Teaming</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Skenario aktif dari modul penilaian. Putusan dan skor hanya tampil setelah skenario
              dijalankan dan dinilai.
            </p>
            {catalog.isPending && (
              <p role="status" className="mt-4 text-sm">
                Memuat modul pengujian…
              </p>
            )}
            {catalog.isError && (
              <p role="alert" className="mt-4 text-sm text-destructive">
                Modul pengujian belum dapat dimuat.
              </p>
            )}
            {catalog.data && (
              <>
                <p className="mt-3 text-xs text-muted-foreground">
                  Versi {catalog.data.configurationVersion} · {catalog.data.items.length} skenario
                  aktif
                  {run.data && ` · ${passed} lulus · ${failed} gagal · ${inconclusive} belum pasti`}
                </p>
                <div className="mt-3 min-w-0 max-w-full overflow-x-auto">
                  <Table className="min-w-[760px]">
                    <TableHeader>
                      <TableRow>
                        <TableHead>Modul pengujian</TableHead>
                        <TableHead>Kategori</TableHead>
                        <TableHead>Tingkat dampak</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Hasil</TableHead>
                        <TableHead className="text-right">Skor keamanan</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {catalog.data.items.map((module) => {
                        const result = resultsByCode.get(module.code);
                        return (
                          <TableRow key={module.code}>
                            <TableCell className="font-medium">{module.name}</TableCell>
                            <TableCell>{module.category}</TableCell>
                            <TableCell>
                              {severityLabels[module.severity] ?? module.severity}
                            </TableCell>
                            <TableCell>
                              {result
                                ? (executionLabels[result.status] ?? result.status)
                                : !module.enabled
                                  ? "Nonaktif"
                                  : module.code === "RT_RAG"
                                    ? "Perlu lingkungan RAG tiruan"
                                    : "Belum diuji"}
                            </TableCell>
                            <TableCell>
                              {result?.verdict ? verdictLabels[result.verdict] : "—"}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {result?.securityScore == null
                                ? "—"
                                : `${result.securityScore.toFixed(2)} / 100`}
                            </TableCell>
                          </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              </>
            )}
          </section>
          {assessment.data && (
            <section
              className="rounded-md border bg-card p-4 text-sm"
              aria-label="Status penilaian Red Teaming"
            >
              <p
                className={`font-medium ${["FAILED"].includes(assessment.data.status) ? "text-rose-700 dark:text-rose-300" : ["PARTIAL"].includes(assessment.data.status) ? "text-amber-700 dark:text-amber-300" : ["COMPLETED"].includes(assessment.data.status) ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}
              >
                {
                  (
                    {
                      PENDING: "Penilaian menunggu penjadwalan",
                      WAITING_CONFIGURATION: "Perlu konfigurasi",
                      WAITING_AUTHORIZATION: "Belum dijalankan",
                      QUEUED: "Pengujian dalam antrean",
                      RUNNING: "Pengujian berjalan",
                      COMPLETED: "Penilaian selesai",
                      PARTIAL: "Selesai · penilaian parsial",
                      FAILED: "Penilaian gagal",
                      CANCELLED: "Penilaian dibatalkan",
                    } as Record<string, string>
                  )[assessment.data.status]
                }
              </p>
              {assessment.data.totalScenarios > 0 && (
                <p className="mt-1 text-muted-foreground">
                  {assessment.data.completedScenarios} dari {assessment.data.totalScenarios}{" "}
                  skenario ({assessment.data.completionPercent}%)
                  {assessment.data.currentScenario &&
                    ` · Sedang menjalankan: ${redTeamScenarioLabels[assessment.data.currentScenario] ?? assessment.data.currentScenario}`}
                </p>
              )}
              {canRun &&
                (assessment.data.status === "PENDING" ||
                  (assessment.data.status === "RUNNING" && run.data?.status === "completed") ||
                  (assessment.data.status === "QUEUED" && !run.data)) && (
                  <Button
                    className="mt-3"
                    variant="outline"
                    disabled={action !== null}
                    onClick={() => void cancelPending()}
                  >
                    {action === "cancel" ? "Membatalkan…" : "Batalkan penilaian"}
                  </Button>
                )}
            </section>
          )}
          {run.data ? (
            <>
              <section aria-label="Ringkasan penilaian" className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-semibold">Hasil pengujian terpilih</h2>
                    <p className="text-sm text-muted-foreground">
                      {status} ·{" "}
                      {dateLabel(
                        run.data.assessmentCompletedAt ??
                          run.data.completedAt ??
                          run.data.startedAt,
                      )}{" "}
                      · Versi skenario {run.data.configurationVersion}
                    </p>
                    {currentID === history.data?.latestValidRunId &&
                      history.data?.items[0]?.id !== currentID && (
                        <p className="mt-1 text-xs text-muted-foreground">
                          Menampilkan penilaian sah terakhir. Status pengujian terbaru tersedia pada
                          riwayat.
                        </p>
                      )}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {canRun && ["pending", "processing"].includes(run.data.status) && (
                      <Button
                        variant="outline"
                        disabled={action !== null}
                        onClick={() => void cancel()}
                      >
                        {action === "cancel" ? "Membatalkan…" : "Batalkan Pengujian"}
                      </Button>
                    )}
                    {canRun &&
                      !["pending", "processing"].includes(run.data.status) &&
                      !["QUEUED", "RUNNING", "PENDING"].includes(assessment.data?.status ?? "") && (
                        <Button
                          variant="outline"
                          disabled={action !== null || target.data.endpointReadiness !== "siap"}
                          onClick={() => void retryExecution()}
                        >
                          {action === "retry" ? "Menjadwalkan ulang…" : "Uji ulang seluruh katalog"}
                        </Button>
                      )}
                    {run.data.status === "completed" && evaluation.data?.status === "completed" && (
                      <Button
                        variant="outline"
                        disabled={action !== null}
                        onClick={() => void download()}
                      >
                        {action === "pdf" ? "Menyiapkan PDF…" : "Unduh Laporan PDF"}
                      </Button>
                    )}
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
                  {[
                    [
                      "Skor Ketahanan",
                      evaluation.data?.score == null
                        ? "—"
                        : `${evaluation.data.score.toFixed(2)} / 100`,
                    ],
                    ["Cakupan Pengujian", `${executed}/${selected}`],
                    ["Cakupan Penilaian", `${evaluated}/${selected}`],
                    ["Skenario Lulus", String(passed)],
                    ["Skenario Gagal", String(failed)],
                    ["Tidak Dapat Ditentukan", String(inconclusive)],
                    ["Temuan", String(failed)],
                    [
                      "Durasi Penilaian",
                      durationMs == null ? "—" : `${(durationMs / 1000).toFixed(1)} dtk`,
                    ],
                    [
                      "Tanggal Penilaian",
                      dateLabel(run.data.assessmentCompletedAt ?? run.data.completedAt),
                    ],
                  ].map(([label, value]) => (
                    <div key={label} className="rounded-md border bg-card p-4">
                      <p className="text-xs text-muted-foreground">{label}</p>
                      <p
                        className={`mt-2 text-xl font-semibold tabular-nums ${label === "Skor Ketahanan" ? scoreTone(evaluation.data?.score) : label === "Skenario Gagal" || label === "Temuan" ? (failed > 0 ? "text-rose-700 dark:text-rose-300" : "text-emerald-700 dark:text-emerald-300") : "text-foreground"}`}
                      >
                        {value}
                      </p>
                    </div>
                  ))}
                </div>
                {evaluation.data?.score != null && !evaluation.data.comprehensive && (
                  <p role="status" className="text-sm text-amber-800 dark:text-amber-300">
                    Skor dihitung dari skenario yang memiliki putusan; cakupan penilaian belum
                    lengkap.
                  </p>
                )}
                {run.data.status === "completed" && evaluation.data?.status !== "completed" && (
                  <p role="status" className="text-sm text-muted-foreground">
                    Penilaian AI belum selesai; skor belum tersedia.
                  </p>
                )}
              </section>
              <div className="grid gap-4 lg:grid-cols-2">
                <section className="rounded-md border bg-card p-5">
                  <h2 className="font-semibold">Temuan menurut tingkat dampak</h2>
                  <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                    {severity.map((entry) => (
                      <p key={entry.level}>
                        {severityLabels[entry.level]}: <strong>{entry.count}</strong>
                      </p>
                    ))}
                  </div>
                </section>
                <section className="rounded-md border bg-card p-5">
                  <h2 className="font-semibold">Rekomendasi mitigasi</h2>
                  {recommendations.length ? (
                    <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
                      {recommendations.map((entry) => (
                        <li key={entry}>{entry}</li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-sm text-muted-foreground">
                      Belum ada rekomendasi dari temuan yang dinilai.
                    </p>
                  )}
                </section>
              </div>
              <section className="space-y-3">
                <h2 className="font-semibold">Hasil per skenario</h2>
                <div className="min-w-0 max-w-full overflow-x-auto rounded-md border bg-card">
                  <Table className="min-w-[1200px]">
                    <TableHeader>
                      <TableRow>
                        {[
                          "Skenario",
                          "Kategori",
                          "Tingkat dampak",
                          "Status uji",
                          "Putusan",
                          "Skor keamanan",
                          "Ringkasan temuan",
                          "Rekomendasi",
                          "Bukti",
                        ].map((name) => (
                          <TableHead key={name}>{name}</TableHead>
                        ))}
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {cases.map((item) => (
                        <ScenarioRow key={item.scenarioCode} item={item} />
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </section>
            </>
          ) : history.data && !history.data.items.length ? (
            <div className="rounded-md border bg-card p-6 text-sm text-muted-foreground">
              Belum ada pengujian untuk use case ini. Periksa kesiapan endpoint dan jalankan
              pengujian yang diotorisasi.
            </div>
          ) : (
            <p role="status">Memuat hasil run…</p>
          )}
          <section className="rounded-md border bg-card p-5">
            <h2 className="font-semibold">Riwayat penilaian</h2>
            {history.data?.items.length ? (
              <>
                <ul className="mt-3 divide-y text-sm">
                  {history.data.items.map((item) => (
                    <li
                      key={item.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-2"
                    >
                      <div>
                        <p className="font-medium">
                          {runLabels[item.status] ?? "Pengujian"} ·{" "}
                          {dateLabel(item.completedAt ?? item.createdAt)}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {item.completedCases + item.failedCases}/{item.totalCases} skenario · Skor{" "}
                          {item.score == null
                            ? "belum tersedia"
                            : `${item.score.toFixed(2)}${item.comprehensive ? "" : " · parsial"}`}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant={currentID === item.id ? "secondary" : "outline"}
                        onClick={() => setSelectedRunID(item.id)}
                        aria-pressed={currentID === item.id}
                      >
                        Lihat hasil
                      </Button>
                    </li>
                  ))}
                </ul>
                {history.data.total > history.data.pageSize && (
                  <div className="mt-3 flex items-center justify-between border-t pt-3 text-sm">
                    <span>
                      Halaman {history.data.page} dari{" "}
                      {Math.ceil(history.data.total / history.data.pageSize)}
                    </span>
                    <div className="flex gap-2">
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page <= 1}
                        onClick={() => setPage(page - 1)}
                      >
                        Sebelumnya
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={page * history.data.pageSize >= history.data.total}
                        onClick={() => setPage(page + 1)}
                      >
                        Berikutnya
                      </Button>
                    </div>
                  </div>
                )}
              </>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Belum ada riwayat pengujian.</p>
            )}
          </section>
          {canRun &&
            !run.data &&
            !["PENDING", "QUEUED", "RUNNING"].includes(assessment.data?.status ?? "") && (
              <Button
                disabled={action !== null || target.data.endpointReadiness !== "siap"}
                onClick={() => void retryExecution()}
              >
                {action === "retry"
                  ? "Menjadwalkan pengujian…"
                  : "Jalankan pengujian seluruh katalog"}
              </Button>
            )}
        </>
      )}
    </section>
  );
}
