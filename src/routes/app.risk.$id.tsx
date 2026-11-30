import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import { useGrazuSession, GrazuApiError } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
import { getRegisteredUseCase } from "@/lib/use-cases-api";
import { registrationStatusLabels } from "@/lib/use-cases";
import { registrationSteps } from "@/lib/registration-form";
import {
  formatRiskDate,
  downloadRiskReport,
  getRiskRun,
  listRiskRuns,
  queueRiskRun,
  retryRiskRun,
  riskAttachmentUrl,
  riskCounts,
  riskCriteria,
  riskFindingClass,
  riskFindingLabel,
  riskOverallLevelLabel,
  riskRunClass,
  riskRunMessage,
  riskRunStatus,
  type RiskCriterionResult,
  type RiskEvidence,
  type RiskRunDetail,
  type RiskRunSummary,
} from "@/lib/risk-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";
import type { ReactNode } from "react";

export const Route = createFileRoute("/app/risk/$id")({
  validateSearch: (search: Record<string, unknown>): { run?: string } =>
    typeof search["run"] === "string" ? { run: search["run"] } : {},
  head: () =>
    pageHead(
      "Detail Penilaian Risiko",
      "Temuan, bukti, rekomendasi, dan riwayat penilaian risiko use case.",
    ),
  component: RiskDetailPage,
});

function Panel({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="rounded-md border bg-card">
      <div className="border-b px-5 py-4">
        <h2 className="text-sm font-semibold">{title}</h2>
      </div>
      <div className="p-5">{children}</div>
    </section>
  );
}
function Stat({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0 rounded-md border bg-card p-4">
      <p className="text-xs text-muted-foreground">{label}</p>
      <div className="mt-2 break-words text-lg font-semibold">{children}</div>
    </div>
  );
}
function RiskDetailPage() {
  const { id } = Route.useParams();
  const { run: requestedRun } = Route.useSearch();
  const navigate = useNavigate();
  const session = useGrazuSession();
  const record = useQuery({
    queryKey: ["registered-use-case", session.data?.user.id, id],
    queryFn: ({ signal }) => getRegisteredUseCase(id, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const runs = useQuery({
    queryKey: ["risk-runs", session.data?.user.id, id],
    queryFn: ({ signal }) => listRiskRuns(id, signal),
    enabled: record.isSuccess,
    retry: false,
    refetchInterval: (query) =>
      ["pending", "processing"].includes(query.state.data?.runs[0]?.status ?? "") ? 4000 : false,
  });
  const latest = runs.data?.runs[0];
  const latestCompleted = runs.data?.runs.find((run) => run.status === "completed");
  const selectedId = requestedRun ?? latestCompleted?.id ?? latest?.id;
  const selected = runs.data?.runs.find((run) => run.id === selectedId);
  const detail = useQuery({
    queryKey: ["risk-run", session.data?.user.id, id, selectedId],
    queryFn: ({ signal }) => getRiskRun(id, selectedId!, signal),
    enabled: record.isSuccess && Boolean(selected),
    retry: false,
    refetchInterval: (query) =>
      ["pending", "processing"].includes(query.state.data?.status ?? "") ? 4000 : false,
  });
  const client = useQueryClient();
  const action = useMutation({
    mutationFn: () =>
      latest?.status === "failed" ? retryRiskRun(id, latest.id) : queueRiskRun(id),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["risk-runs"] });
      await client.invalidateQueries({ queryKey: ["risk-run"] });
      if (requestedRun) void navigate({ to: "/app/risk/$id", params: { id }, search: {} });
    },
  });
  const report = useMutation({ mutationFn: () => downloadRiskReport(id, selected!.id) });
  if (record.isPending)
    return (
      <p role="status" className="py-12 text-sm text-muted-foreground">
        Memuat use case…
      </p>
    );
  if (record.isError)
    return <AccessState error={record.error} retry={() => void record.refetch()} />;
  if (record.data.registrationStatus === "draft")
    return (
      <AccessState
        error={new GrazuApiError("Use case belum terdaftar.", 409)}
        retry={() => void record.refetch()}
      />
    );
  return (
    <>
      <Link
        to="/app/risk"
        className="inline-flex min-h-11 items-center text-sm text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        ← Kembali ke Dashboard Risiko
      </Link>
      <header className="mb-6 mt-2 flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-2xl font-semibold">{record.data.title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {record.data.organizationName} · Penilaian Risiko AI
          </p>
        </div>
        {record.data.canEdit && (!latest || latest.status === "failed") && (
          <Button onClick={() => action.mutate()} disabled={action.isPending}>
            {action.isPending
              ? "Mengirim permintaan…"
              : latest?.status === "failed"
                ? "Jalankan Ulang Penilaian"
                : "Jalankan Penilaian"}
          </Button>
        )}
        {selected?.status === "completed" && (
          <Button variant="outline" onClick={() => report.mutate()} disabled={report.isPending}>
            {report.isPending ? "Menyiapkan PDF…" : "Unduh Laporan PDF"}
          </Button>
        )}
      </header>
      {action.isError && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          {action.error.message}
        </p>
      )}
      {report.isError && (
        <p role="alert" className="mb-5 text-sm text-destructive">
          {report.error.message}
        </p>
      )}
      <div className="space-y-6">
        <Overview record={record.data} assessedAt={selected?.completedAt ?? selected?.createdAt} />
        {runs.isPending ? (
          <p role="status" className="rounded-md border bg-card p-5 text-sm text-muted-foreground">
            Memuat riwayat penilaian…
          </p>
        ) : runs.isError ? (
          <p role="alert" className="rounded-md border p-5 text-sm text-destructive">
            Riwayat penilaian belum dapat dimuat.{" "}
            <button className="underline" onClick={() => void runs.refetch()}>
              Coba lagi
            </button>
          </p>
        ) : (
          <>
            {latest &&
              (latest.status === "pending" || latest.status === "processing") &&
              selected?.id !== latest.id && (
                <p role="status" className="rounded-md border bg-card p-5 text-sm">
                  Penilaian terbaru: {riskRunStatus(latest.status)}. Hasil selesai terakhir
                  ditampilkan di bawah.
                </p>
              )}
            {latest?.status === "failed" && selected?.id !== latest.id && (
              <p role="alert" className="rounded-md border bg-card p-5 text-sm text-destructive">
                Penilaian terbaru gagal. Hasil selesai terakhir tetap tersedia di bawah.{" "}
                {latest.errorMessage}
              </p>
            )}
            <Summary run={selected} detail={detail.data} record={record.data} />
            {!latest && (
              <p role="status" className="rounded-md border bg-card p-5 text-sm">
                {riskRunMessage()}
              </p>
            )}
            {requestedRun && !selected && (
              <p role="alert" className="rounded-md border p-5 text-sm text-destructive">
                Run riwayat tidak ditemukan untuk use case ini.
              </p>
            )}
            {selected && (
              <>
                <p role="status" className="rounded-md border bg-card p-5 text-sm">
                  {riskRunMessage(selected.status)}
                  {selected.stage === "waiting_markdown" &&
                    " Menunggu pemrosesan dokumen pendukung."}
                  {selected.status === "failed" &&
                    selected.errorMessage &&
                    ` ${selected.errorMessage}`}
                  {requestedRun && selected.id !== latest?.id ? " Anda melihat hasil riwayat." : ""}
                </p>
                {(selected.status === "pending" || selected.status === "processing") && (
                  <div className="rounded-md border bg-card p-5">
                    <p className="mb-3 text-sm text-muted-foreground">
                      Progres penilaian: {selected.progressPercent}%
                    </p>
                    <Progress
                      value={selected.progressPercent}
                      aria-label="Progres penilaian risiko"
                    />
                  </div>
                )}
                {detail.isPending ? (
                  <p role="status" className="text-sm text-muted-foreground">
                    Memuat rincian penilaian…
                  </p>
                ) : detail.isError ? (
                  <p role="alert" className="text-sm text-destructive">
                    Rincian penilaian belum dapat dimuat.{" "}
                    <button className="underline" onClick={() => void detail.refetch()}>
                      Coba lagi
                    </button>
                  </p>
                ) : detail.data.status === "completed" ? (
                  <>
                    <Panel title="Ringkasan eksekutif">
                      <p className="whitespace-pre-line text-sm leading-7">
                        {detail.data.structuredOutput?.summary.executiveSummary ||
                          "Ringkasan eksekutif tidak tersimpan pada run ini."}
                      </p>
                      {detail.data.structuredOutput?.summary.riskRationale && (
                        <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">
                          {detail.data.structuredOutput.summary.riskRationale}
                        </p>
                      )}
                    </Panel>
                    <p className="rounded-md border border-warning/30 bg-warning-soft px-4 py-3 text-xs leading-5 text-warning">
                      Temuan dan saran LLM merupakan asesmen awal yang memerlukan tinjauan manusia.
                      Ketiadaan bukti tidak membuktikan bahwa sistem aman.
                    </p>
                    <Criteria detail={detail.data} record={record.data} />
                    <Recommendations detail={detail.data} />
                    <Panel title="Keterbatasan penilaian">
                      <TextList
                        title="Batas bukti dan metode"
                        items={
                          detail.data.structuredOutput?.summary.assessmentLimitations ??
                          detail.data.assessmentLimitations
                        }
                        empty="Keterbatasan tidak dirinci pada hasil ini."
                      />
                    </Panel>
                    <Panel title="Dasar Regulasi & Pedoman">
                      <p className="text-sm leading-6 text-muted-foreground">
                        Hasil penilaian ini tidak memuat kutipan hukum terverifikasi. Periksa sumber
                        resmi secara terpisah sebelum menetapkan kewajiban atau keputusan kepatuhan.
                      </p>
                    </Panel>
                  </>
                ) : null}
              </>
            )}
            <History
              runs={runs.data.runs}
              selectedId={selectedId}
              onSelect={(runId) =>
                void navigate({
                  to: "/app/risk/$id",
                  params: { id },
                  search: runId === (latestCompleted?.id ?? latest?.id) ? {} : { run: runId },
                })
              }
            />
          </>
        )}
      </div>
    </>
  );
}
function AccessState({ error, retry }: { error: Error; retry: () => void }) {
  const denied = error instanceof GrazuApiError && [403, 404].includes(error.status);
  return (
    <div role="alert" className="py-16 text-center">
      <h1 className="text-lg font-semibold">
        {denied
          ? "Use case tidak ditemukan atau tidak dapat diakses"
          : "Use case belum dapat dimuat"}
      </h1>
      <div className="mt-5 flex justify-center gap-3">
        <Button asChild variant="outline">
          <Link to="/app/risk">Kembali</Link>
        </Button>
        {!denied && (
          <Button variant="outline" onClick={retry}>
            Coba lagi
          </Button>
        )}
      </div>
    </div>
  );
}
function Overview({
  record,
  assessedAt,
}: {
  record: RegisteredUseCase;
  assessedAt: string | null | undefined;
}) {
  const fields: [string, string][] = [
    ["Nama produk", record.title],
    ["Organisasi", record.organizationName],
    ["Sektor", record.data.sector || "Belum diisi"],
    ["Status pengembangan", record.data.devStatus || "Belum diisi"],
    [
      "Status registrasi",
      registrationStatusLabels[record.registrationStatus] ?? record.registrationStatus,
    ],
    ["Waktu penilaian", formatRiskDate(assessedAt)],
  ];
  return (
    <Panel title="Ikhtisar Use Case">
      <dl className="grid gap-4 text-sm sm:grid-cols-2 xl:grid-cols-3">
        {fields.map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-1 break-words font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </Panel>
  );
}
function Summary({
  run,
  detail,
  record,
}: {
  run: RiskRunSummary | undefined;
  detail: RiskRunDetail | undefined;
  record: RegisteredUseCase;
}) {
  const counts = detail?.status === "completed" ? riskCounts(detail.criteria) : undefined;
  const overall = detail?.structuredOutput?.overallRisk;
  return (
    <Panel title="Ringkasan Penilaian">
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Status hasil ditampilkan">
          <span className={`status ${run ? riskRunClass(run.status) : "status-info"}`}>
            {run ? riskRunStatus(run.status) : "Belum tersedia"}
          </span>
        </Stat>
        <Stat label="Deklarasi awal pemilik use case">
          {record.data.risk || "Belum diisi"}
        </Stat>
        <Stat label="Klasifikasi Risiko AI">
          {run?.status === "completed"
            ? riskOverallLevelLabel(overall?.level)
            : "Belum tersedia"}
        </Stat>
        <Stat label="Kriteria dinilai">{counts?.assessed ?? run?.criteriaCount ?? "—"}</Stat>
        <Stat label="Indikasi risiko">{counts?.findings ?? run?.findingsCount ?? "—"}</Stat>
        <Stat label="Bukti belum cukup">{counts?.needsReview ?? run?.needsReviewCount ?? "—"}</Stat>
        <Stat label="Tindak lanjut">
          {run?.status === "completed" ? "Memerlukan tinjauan" : "—"}
        </Stat>
        <Stat label="Revisi registrasi">{run ? `Ke-${run.registrationRevision}` : "—"}</Stat>
        <Stat label="Versi kriteria">{run?.configurationVersion ?? "—"}</Stat>
        <Stat label="ID run">
          <span className="break-all text-xs">{run?.id ?? "—"}</span>
        </Stat>
      </div>
      <p className="mt-4 text-xs leading-5 text-muted-foreground">
        Metode: {overall?.assessmentMethod ?? run?.schemaVersion ?? "Belum tersedia"}.{" "}
        {overall?.rationale ??
          (run?.schemaVersion === "risk_assessment_v1"
            ? "Versi ini mencatat indikasi per kriteria tanpa aturan untuk menetapkan tingkat risiko keseluruhan. Temuan dan deklarasi awal tidak menentukan klasifikasi akhir."
            : "Alasan klasifikasi belum tersedia pada hasil penilaian ini.")}
      </p>
    </Panel>
  );
}
function Criteria({ detail, record }: { detail: RiskRunDetail; record: RegisteredUseCase }) {
  return (
    <Panel title="Lima Kriteria Penilaian">
      <Accordion type="multiple" className="-my-2">
        {riskCriteria.map((criterion) => {
          const item = detail.criteria.find((row) => row.criterionId === criterion.id);
          return (
            <AccordionItem key={criterion.id} value={criterion.id}>
              <AccordionTrigger className="min-h-12 gap-3">
                <span className="flex min-w-0 flex-wrap items-center gap-2 text-left">
                  <span>{criterion.name}</span>
                  <span
                    className={`status ${item ? riskFindingClass(item.findingStatus) : "status-info"}`}
                  >
                    {item ? riskFindingLabel(item.findingStatus) : "Tidak dinilai"}
                  </span>
                </span>
              </AccordionTrigger>
              <AccordionContent className="space-y-5">
                {item ? (
                  <CriterionBody item={item} record={record} />
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Kriteria ini tidak dinilai pada versi konfigurasi run ini.
                  </p>
                )}
              </AccordionContent>
            </AccordionItem>
          );
        })}
      </Accordion>
    </Panel>
  );
}
function CriterionBody({ item, record }: { item: RiskCriterionResult; record: RegisteredUseCase }) {
  return (
    <div className="space-y-5 text-sm">
      <div>
        <h3 className="text-xs font-semibold">Temuan dan penjelasan</h3>
        <p className="mt-2 whitespace-pre-line leading-6">{item.riskIndicator}</p>
        <p className="mt-2 whitespace-pre-line leading-6 text-muted-foreground">
          {item.explanation}
        </p>
      </div>
      <details className="rounded-md border px-4 py-3">
        <summary className="cursor-pointer font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary">
          Bukti pendukung ({item.evidence.length})
        </summary>
        <div className="mt-4 space-y-3">
          {item.evidence.length ? (
            item.evidence.map((evidence, index) => (
              <Evidence
                key={`${evidence.sourceType}-${evidence.sourceId}-${index}`}
                evidence={evidence}
                record={record}
              />
            ))
          ) : (
            <p className="text-muted-foreground">
              Belum ada bukti yang dapat dirujuk dari input penilaian ini.
            </p>
          )}
        </div>
      </details>
      <TextList
        title="Informasi yang belum tersedia"
        items={item.missingInformation}
        empty="Tidak ada informasi tambahan yang dicatat."
      />
      <TextList
        title="Kontrol yang terdokumentasi"
        items={item.mitigationObservations}
        empty="Belum ada kontrol yang tercatat dalam hasil penilaian."
      />
      <TextList
        title="Saran tindak lanjut dari LLM"
        items={item.recommendations}
        empty="Tidak ada saran tambahan yang dicatat."
      />
    </div>
  );
}
function Evidence({ evidence, record }: { evidence: RiskEvidence; record: RegisteredUseCase }) {
  const attachment =
    evidence.sourceType === "attachment_markdown"
      ? record.attachments?.find(
          (item) => item.id === evidence.sourceId && item.kind === "supporting",
        )
      : undefined;
  const field = evidence.location.startsWith("registration.data.")
    ? evidence.location.slice("registration.data.".length)
    : "";
  const label = registrationSteps
    .flatMap((step) => step.fields)
    .find((item) => item.key === field)?.label;
  const part = /^part:(\d+)$/.exec(evidence.location);
  return (
    <div className="min-w-0 rounded-md border bg-background p-3">
      <p className="break-words text-xs font-medium">
        {evidence.sourceType === "registration"
          ? (label ?? "Field registrasi")
          : (attachment?.fileName ?? "Dokumen tidak tersedia")}
      </p>
      <p className="mt-1 break-all text-xs text-muted-foreground">
        {evidence.sourceType === "registration"
          ? evidence.location
          : part
            ? `Bagian dokumen ${part[1]} · Lampiran ${evidence.sourceId}`
            : evidence.location}
      </p>
      {evidence.sourceType === "attachment_markdown" && !attachment ? (
        <p className="mt-3 text-xs text-muted-foreground">
          Cuplikan tidak ditampilkan karena lampiran tidak tersedia.
        </p>
      ) : (
        <blockquote className="mt-3 border-l-2 border-primary/50 pl-3 text-sm leading-6 text-muted-foreground">
          {evidence.excerpt}
        </blockquote>
      )}
      {evidence.sourceType === "registration" ? (
        <Link
          to="/app/use-cases/$id"
          params={{ id: record.id }}
          className="mt-3 inline-flex min-h-11 items-center text-xs text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          Lihat registrasi
        </Link>
      ) : attachment ? (
        <div className="mt-3 flex flex-wrap gap-4">
          <a
            href={riskAttachmentUrl(record.id, attachment.id, "markdown")}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center text-xs text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Lihat Markdown
          </a>
          <a
            href={riskAttachmentUrl(record.id, attachment.id, "download")}
            className="inline-flex min-h-11 items-center text-xs text-primary underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            Unduh dokumen
          </a>
        </div>
      ) : null}
    </div>
  );
}
function TextList({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h3 className="text-xs font-semibold">{title}</h3>
      {items.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 leading-6 text-muted-foreground">
          {items.map((item, index) => (
            <li key={index}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}
function Recommendations({ detail }: { detail: RiskRunDetail }) {
  const recommendations = detail.criteria.flatMap((criterion) =>
    criterion.recommendations.map((text) => ({
      criterion:
        riskCriteria.find((item) => item.id === criterion.criterionId)?.name ??
        criterion.criterionId,
      text,
    })),
  );
  return (
    <Panel title="Rekomendasi dan Keterbatasan">
      <p className="mb-4 text-xs leading-5 text-muted-foreground">
        Daftar berikut adalah saran LLM untuk ditinjau, bukan persyaratan yang telah dikonfirmasi.
      </p>
      {recommendations.length ? (
        <ul className="space-y-3">
          {recommendations.map((item, index) => (
            <li key={index} className="rounded-md border p-3 text-sm">
              <span className="font-medium">{item.criterion}</span>
              <p className="mt-1 leading-6 text-muted-foreground">{item.text}</p>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-sm text-muted-foreground">
          Tidak ada rekomendasi tambahan yang dicatat.
        </p>
      )}
      <TextList
        title="Keterbatasan penilaian"
        items={detail.assessmentLimitations}
        empty="Keterbatasan tidak dirinci pada hasil ini."
      />
    </Panel>
  );
}
function History({
  runs,
  selectedId,
  onSelect,
}: {
  runs: RiskRunSummary[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <Panel title="Riwayat Penilaian">
      {runs.length ? (
        <ol className="divide-y">
          {runs.map((run) => (
            <li
              key={run.id}
              className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <p className="font-medium">
                  {formatRiskDate(run.completedAt ?? run.createdAt)}{" "}
                  <span className={`status ml-2 ${riskRunClass(run.status)}`}>
                    {riskRunStatus(run.status)}
                  </span>
                </p>
                <p className="mt-2 break-all text-xs text-muted-foreground">
                  Revisi registrasi {run.registrationRevision} · Kriteria {run.configurationVersion}{" "}
                  · Model{" "}
                  {run.modelConfigurationId
                    ? `${run.modelConfigurationId} (revisi ${run.modelRevision})`
                    : "belum tercatat"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {run.criteriaCount} kriteria · {run.findingsCount} indikasi risiko ·{" "}
                  {run.needsReviewCount} bukti belum cukup
                </p>
              </div>
              <Button
                variant={selectedId === run.id ? "secondary" : "outline"}
                size="sm"
                onClick={() => onSelect(run.id)}
                aria-current={selectedId === run.id ? "true" : undefined}
              >
                {selectedId === run.id ? "Sedang ditampilkan" : "Buka hasil"}
              </Button>
            </li>
          ))}
        </ol>
      ) : (
        <p className="text-sm text-muted-foreground">
          Belum ada riwayat penilaian untuk use case ini.
        </p>
      )}
    </Panel>
  );
}
