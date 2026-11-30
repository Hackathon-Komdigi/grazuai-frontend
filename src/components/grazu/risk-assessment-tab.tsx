import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { RiskAssessmentResults } from "@/components/grazu/risk-assessment-results";
import { AssessmentStartButton } from "@/components/grazu/assessment-start-button";
import { useGrazuSession } from "@/lib/grazu-api";
import {
  downloadRiskReport,
  formatRiskDate,
  getRiskRun,
  listRiskRuns,
  queueRiskRun,
  retryRiskRun,
  riskCounts,
  riskOverallLevelLabel,
  riskRequestError,
  riskRunClass,
  riskRunStatus,
} from "@/lib/risk-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

export function RiskAssessmentTab({ record }: { record: RegisteredUseCase }) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const id = record.id;
  const runs = useQuery({
    queryKey: ["risk-runs", session.data?.user.id, id],
    queryFn: ({ signal }) => listRiskRuns(id, signal),
    enabled: session.isSuccess && record.registrationStatus !== "draft",
    retry: false,
    refetchInterval: (query) =>
      ["pending", "processing"].includes(query.state.data?.runs[0]?.status ?? "") ? 4000 : false,
  });
  const latest = runs.data?.runs[0];
  const completed = runs.data?.runs.find((run) => run.status === "completed");
  const detail = useQuery({
    queryKey: ["risk-run", session.data?.user.id, id, completed?.id],
    queryFn: ({ signal }) => getRiskRun(id, completed!.id, signal),
    enabled: Boolean(completed),
    retry: false,
  });
  const action = useMutation({
    mutationFn: () =>
      latest?.status === "failed" ? retryRiskRun(id, latest.id) : queueRiskRun(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["organization-summary"] });
      await client.invalidateQueries({ queryKey: ["risk-runs", session.data?.user.id, id] });
      await client.invalidateQueries({ queryKey: ["risk-run", session.data?.user.id, id] });
    },
  });
  const report = useMutation({ mutationFn: () => downloadRiskReport(id, completed!.id) });
  if (record.registrationStatus === "draft")
    return (
      <p className="rounded-md border bg-card p-5 text-sm">
        Kirim pengajuan sebelum menjalankan penilaian risiko.
      </p>
    );
  if (runs.isPending)
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm">
        Memuat status penilaian risiko…
      </p>
    );
  if (runs.isError)
    return (
      <div role="alert" className="rounded-md border bg-card p-5 text-sm">
        <p>{riskRequestError(runs.error)}</p>
        <Button className="mt-3" variant="outline" onClick={() => void runs.refetch()}>
          Coba lagi
        </Button>
      </div>
    );
  const counts = detail.data?.status === "completed" ? riskCounts(detail.data.criteria) : undefined;
  const busy = latest?.status === "pending" || latest?.status === "processing";
  const platformAdmin = session.data?.roles?.some((role) => role === "admin" || role === "superadmin") === true;
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">Penilaian Risiko</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Hasil dari data registrasi dan dokumen pendukung tersimpan.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {["registered", "approved"].includes(record.registrationStatus) && (record.canEdit || platformAdmin) && !busy && (
              <AssessmentStartButton
                name="Penilaian Risiko"
                buttonLabel={latest ? "Jalankan Ulang Penilaian Risiko" : "Jalankan Penilaian Risiko"}
                pending={action.isPending}
                adminExempt={platformAdmin}
                onConfirm={() => action.mutate()}
              />
            )}
            {completed && (
              <Button variant="outline" onClick={() => report.mutate()} disabled={report.isPending}>
                {report.isPending ? "Menyiapkan PDF…" : "Unduh Laporan PDF"}
              </Button>
            )}
            <Button asChild variant="outline">
              <Link to="/app/risk/$id" params={{ id }}>
                Lihat Laporan Lengkap
              </Link>
            </Button>
          </div>
        </div>
        {(action.isError || report.isError) && (
          <p role="alert" className="mt-3 text-sm text-destructive">
            {riskRequestError(action.error ?? report.error)}
          </p>
        )}
        <dl className="mt-5 grid gap-4 border-t pt-5 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Status penilaian</dt>
            <dd className="mt-1">
              <span className={`status ${latest ? riskRunClass(latest.status) : "status-info"}`}>
                {latest
                  ? latest.stage === "waiting_markdown"
                    ? "Menunggu pemrosesan dokumen"
                    : riskRunStatus(latest.status)
                  : "Belum ada penilaian"}
              </span>
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tanggal penilaian</dt>
            <dd className="mt-1 font-medium">
              {formatRiskDate(completed?.completedAt ?? latest?.createdAt)}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Deklarasi awal pemilik use case</dt>
            <dd className="mt-1 font-medium">
              {record.data?.risk || "Belum diisi"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Klasifikasi Risiko AI</dt>
            <dd className="mt-1 font-medium">
              {detail.data?.status === "completed"
                ? riskOverallLevelLabel(detail.data.structuredOutput?.overallRisk?.level)
                : "Belum tersedia"}
              {detail.data?.structuredOutput?.overallRisk?.score ? ` · ${detail.data.structuredOutput.overallRisk.score}/25` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Kriteria diperiksa</dt>
            <dd className="mt-1 font-medium">
              {counts?.assessed ?? (completed ? completed.criteriaCount : "—")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Indikasi risiko</dt>
            <dd className="mt-1 font-medium">
              {counts?.findings ?? (completed ? completed.findingsCount : "—")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Perlu tinjauan bukti</dt>
            <dd className="mt-1 font-medium">
              {counts?.needsReview ?? (completed ? completed.needsReviewCount : "—")}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tinjauan manusia</dt>
            <dd className="mt-1 font-medium">
              {detail.data?.structuredOutput?.requiresHumanReview ? "Memerlukan tinjauan" : "—"}
            </dd>
          </div>
        </dl>
        {completed && (
          <p className="mt-4 text-xs leading-5 text-muted-foreground">
            Metode:{" "}
            {detail.data?.structuredOutput?.overallRisk?.assessmentMethod ??
              completed.schemaVersion}
            .{" "}
            {detail.data?.structuredOutput?.overallRisk?.rationale ??
              (completed.schemaVersion === "risk_assessment_v1"
                ? "Versi ini mencatat indikasi per kriteria tanpa aturan untuk menetapkan tingkat risiko keseluruhan. Deklarasi awal bukan klasifikasi hasil AI."
                : "Alasan klasifikasi belum tersedia pada hasil penilaian ini.")}
          </p>
        )}
        {!latest && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Belum ada penilaian untuk use case ini. Pengguna yang berwenang dapat memulainya.
          </p>
        )}
        {latest?.status === "failed" && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            Penilaian gagal.{" "}
            {latest.errorMessage ||
              "Periksa kembali kesiapan dokumen dan model sebelum mencoba lagi."}
          </p>
        )}
        {busy && (
          <div role="status" className="mt-4">
            <p className="mb-2 text-sm">
              {latest.stage === "waiting_markdown"
                ? "Menunggu pemrosesan dokumen pendukung."
                : latest.status === "processing"
                  ? "Sedang dinilai."
                  : "Menunggu penilaian."}
            </p>
            <Progress value={latest.progressPercent} aria-label="Progres penilaian risiko" />
          </div>
        )}
      </section>
      {completed && latest?.id !== completed.id && (
        <p role="status" className="rounded-md border bg-card p-4 text-sm">
          Hasil di bawah berasal dari penilaian selesai terakhir. Status di atas menunjukkan proses
          terbaru.
        </p>
      )}
      {completed && detail.isPending && (
        <p role="status" className="text-sm">
          Memuat hasil penilaian tersimpan…
        </p>
      )}
      {completed && detail.isError && (
        <div role="alert" className="rounded-md border p-5 text-sm">
          <p>{riskRequestError(detail.error)}</p>
          <Button className="mt-3" variant="outline" onClick={() => void detail.refetch()}>
            Coba lagi
          </Button>
        </div>
      )}
      {completed && detail.data && <RiskAssessmentResults detail={detail.data} record={record} />}
      {runs.data.runs.length > 1 && (
        <section className="rounded-md border bg-card p-5">
          <h3 className="font-semibold">Riwayat penilaian</h3>
          <ul className="mt-3 divide-y text-sm">
            {runs.data.runs.map((run) => (
              <li key={run.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                <span>
                  {formatRiskDate(run.completedAt ?? run.createdAt)} · {riskRunStatus(run.status)}
                </span>
                <Link
                  className="text-primary underline"
                  to="/app/risk/$id"
                  params={{ id }}
                  search={{ run: run.id }}
                >
                  Lihat run
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
