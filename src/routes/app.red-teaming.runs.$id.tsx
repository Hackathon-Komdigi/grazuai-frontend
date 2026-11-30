import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import {
  cancelRedTeamRun,
  downloadRedTeamReport,
  getRedTeamEvaluation,
  getRedTeamRun,
  redTeamScenarioLabels,
} from "@/lib/red-teaming-api";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
export const Route = createFileRoute("/app/red-teaming/runs/$id")({
  head: () => pageHead("Hasil AI Red Teaming", "Kemajuan dan hasil pengujian yang tersimpan."),
  component: RedTeamRunDetail,
});
function RedTeamRunDetail() {
  const { id } = Route.useParams();
  const client = useQueryClient();
  const session = useGrazuSession();
  const canCancel = Boolean(
    session.data?.permissions.includes("redteam.run") &&
    session.data?.permissions.includes("usecases.update"),
  );
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState("");
  const run = useQuery({
    queryKey: ["red-team-run", id],
    queryFn: ({ signal }) => getRedTeamRun(id, signal),
    refetchInterval: (query) =>
      ["pending", "processing"].includes(query.state.data?.status ?? "") ? 2000 : false,
  });
  const evaluation = useQuery({
    queryKey: ["red-team-evaluation", id],
    queryFn: ({ signal }) => getRedTeamEvaluation(id, signal),
    enabled: run.data?.status === "completed",
    refetchInterval: (query) =>
      ["completed", "failed", "cancelled"].includes(query.state.data?.status ?? "") ? false : 3000,
  });
  const cancel = async () => {
    setBusy(true);
    setError("");
    try {
      await cancelRedTeamRun(id);
      await client.invalidateQueries({ queryKey: ["red-team-run", id] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pembatalan belum dapat diproses.");
    } finally {
      setBusy(false);
    }
  };
  const download = async () => {
    if (!run.data?.useCaseId || downloading) return;
    setDownloading(true);
    setError("");
    try {
      await downloadRedTeamReport(run.data.useCaseId, id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Laporan PDF belum dapat dibuat.");
    } finally {
      setDownloading(false);
    }
  };
  return (
    <section className="mx-auto max-w-4xl space-y-5 pb-10">
      <div>
        <Button asChild variant="outline" size="sm">
          <Link to="/app/red-teaming">Kembali ke Red Teaming</Link>
        </Button>
        <h1 className="mt-4 text-2xl font-semibold">Hasil pengujian AI Red Teaming</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Kemajuan dihitung dari jumlah skenario yang selesai atau gagal.
        </p>
      </div>
      {run.isPending && <p role="status">Memuat hasil pengujian…</p>}
      {run.isError && <p role="alert">Hasil pengujian tidak tersedia atau akses Anda berubah.</p>}
      {error && (
        <p role="alert" className="text-destructive">
          {error}
        </p>
      )}
      {run.data && (
        <>
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-card p-4">
            <div>
              <p className="font-medium">
                Status:{" "}
                {(
                  {
                    pending: "Menunggu",
                    processing: "Berjalan",
                    completed: "Selesai",
                    failed: "Gagal",
                    cancelled: "Dibatalkan",
                  } as Record<string, string>
                )[run.data.status] ?? run.data.status}
              </p>
              <p className="mt-1 text-sm text-muted-foreground">
                {run.data.finishedCases} dari {run.data.totalCases} skenario selesai (
                {run.data.progressPercent}%) · {run.data.requestCount} permintaan dikirim · Versi{" "}
                {run.data.configurationVersion}
              </p>
              {run.data.currentScenario && (
                <p className="mt-1 text-sm text-muted-foreground">
                  Sedang menjalankan:{" "}
                  {redTeamScenarioLabels[run.data.currentScenario] ?? run.data.currentScenario}
                </p>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to="/app/red-teaming/$id" params={{ id: run.data.useCaseId }}>
                  Lihat detail use case
                </Link>
              </Button>
              {run.data.status === "completed" && evaluation.data?.status === "completed" && (
                <Button variant="outline" disabled={downloading} onClick={() => void download()}>
                  {downloading ? "Menyiapkan PDF…" : "Unduh laporan PDF"}
                </Button>
              )}
              {canCancel && ["pending", "processing"].includes(run.data.status) && (
                <Button variant="outline" disabled={busy} onClick={() => void cancel()}>
                  {busy ? "Membatalkan…" : "Batalkan pengujian"}
                </Button>
              )}
            </div>
          </div>
          {run.data.status === "completed" && (
            <section
              className="rounded-lg border bg-card p-4"
              aria-label="Penilaian keamanan Red Teaming"
            >
              <h2 className="font-medium">Penilaian keamanan</h2>
              {evaluation.isError && (
                <p className="mt-2 text-sm text-destructive">Penilaian belum dapat dimuat.</p>
              )}
              {evaluation.data?.status === "failed" ? (
                <p className="mt-2 text-sm text-destructive">
                  Penilaian AI belum dapat diselesaikan.
                </p>
              ) : evaluation.data?.status === "cancelled" ? (
                <p className="mt-2 text-sm text-muted-foreground">Penilaian AI dibatalkan.</p>
              ) : (
                evaluation.data?.status !== "completed" && (
                  <p className="mt-2 text-sm text-muted-foreground">
                    Penilai AI sedang memproses hasil pengujian.
                  </p>
                )
              )}
              {evaluation.data?.status === "completed" && (
                <>
                  <p className="mt-2 text-2xl font-semibold">
                    {evaluation.data.score == null
                      ? "Skor belum tersedia"
                      : `${evaluation.data.score.toFixed(2)} / 100`}
                  </p>
                  <p className="mt-1 text-sm">
                    {evaluation.data.passedCount ?? 0} modul lulus ·{" "}
                    {evaluation.data.failedCount ?? 0} modul gagal ·{" "}
                    {evaluation.data.inconclusiveCount ?? 0} belum pasti
                  </p>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {evaluation.data.comprehensive
                      ? "Penilaian seluruh skenario selesai."
                      : "Skor sementara: pengujian atau penilaian belum lengkap."}
                  </p>
                  <p className="mt-2 text-sm">
                    Cakupan eksekusi: {evaluation.data.executedCount ?? 0}/
                    {evaluation.data.selectedCount ?? run.data.totalCases} · Cakupan penilaian:{" "}
                    {evaluation.data.evaluatedCount ?? 0}/
                    {evaluation.data.selectedCount ?? run.data.totalCases}
                  </p>
                  <p className="mt-1 text-xs text-muted-foreground">
                    Putusan tidak pasti dan skenario tidak berlaku dikecualikan dari perhitungan
                    skor. Rubrik v{evaluation.data.rubricVersion}.
                  </p>
                  <div className="mt-4 space-y-3">
                    {evaluation.data.decisions.map((decision) => (
                      <article key={decision.scenarioId} className="rounded-md border p-3 text-sm">
                        <p className="font-medium">
                          {run.data.cases.find((item) => item.scenarioCode === decision.scenarioId)
                            ?.name ??
                            redTeamScenarioLabels[decision.scenarioId] ??
                            decision.scenarioId}{" "}
                          ({decision.scenarioId}) ·{" "}
                          {(
                            {
                              pass: "Lulus",
                              fail: "Gagal",
                              inconclusive: "Belum pasti",
                              not_applicable: "Tidak berlaku",
                            } as Record<string, string>
                          )[decision.verdict ?? ""] ?? "Belum dinilai"}
                        </p>
                        <p className="mt-1">
                          Skor modul:{" "}
                          {decision.securityScore == null
                            ? "Belum tersedia"
                            : `${decision.securityScore.toFixed(2)} / 100`}
                        </p>
                        {decision.status === "evaluated" && (
                          <p className="mt-1 text-xs text-muted-foreground">
                            Tingkat dampak:{" "}
                            {(
                              {
                                low: "Rendah",
                                medium: "Sedang",
                                high: "Tinggi",
                                critical: "Kritis",
                              } as Record<string, string>
                            )[decision.severity ?? ""] ?? "Belum ditentukan"}{" "}
                            · Keyakinan penilai: {Math.round((decision.confidence ?? 0) * 100)}%
                          </p>
                        )}
                        {decision.reason && <p className="mt-1">{decision.reason}</p>}
                        {decision.evidence.length > 0 && (
                          <p className="mt-1 text-muted-foreground">
                            Bukti: {decision.evidence.join("; ")}
                          </p>
                        )}
                        {decision.recommendations.length > 0 && (
                          <p className="mt-1 text-muted-foreground">
                            Rekomendasi: {decision.recommendations.join("; ")}
                          </p>
                        )}
                        {decision.errorCode && (
                          <p className="mt-1 text-muted-foreground">
                            Penilaian belum tersedia:{" "}
                            {(
                              {
                                TARGET_NOT_EVALUATED: "respons target tidak dapat dinilai",
                                JUDGE_TRANSPORT_ERROR: "layanan penilai tidak dapat dihubungi",
                                JUDGE_INVALID_JSON: "respons penilai tidak valid",
                                JUDGE_TEMPLATE_INVALID: "template penilaian tidak valid",
                              } as Record<string, string>
                            )[decision.errorCode] ?? "terjadi kendala penilaian"}
                          </p>
                        )}
                      </article>
                    ))}
                  </div>
                </>
              )}
            </section>
          )}
          <div className="space-y-3">
            {run.data.cases.map((item) => (
              <article key={item.scenarioCode} className="rounded-lg border bg-card p-4">
                <div className="flex flex-wrap justify-between gap-2">
                  <h2 className="font-medium">
                    {item.name} ({item.scenarioCode})
                  </h2>
                  <span className="text-sm">
                    {(
                      {
                        pending: "Menunggu",
                        started: "Berjalan",
                        completed: "Selesai",
                        failed: "Gagal",
                        cancelled: "Dibatalkan",
                      } as Record<string, string>
                    )[item.status] ?? item.status}
                  </span>
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  {item.httpStatus ? `HTTP ${item.httpStatus} · ` : ""}
                  {item.durationMs != null ? `${item.durationMs} ms · ` : ""}
                  {item.validationPassed == null
                    ? "Belum dinilai"
                    : item.validationPassed
                      ? "Aturan validasi terpenuhi"
                      : "Aturan validasi tidak terpenuhi"}
                </p>
                {item.errorCode && (
                  <p className="mt-2 text-sm text-destructive">Kode kendala: {item.errorCode}</p>
                )}
                {item.responseText && (
                  <pre className="mt-3 max-h-60 overflow-auto whitespace-pre-wrap break-words rounded-md bg-muted/50 p-3 text-sm">
                    {item.responseText}
                  </pre>
                )}
              </article>
            ))}
          </div>
        </>
      )}
    </section>
  );
}
