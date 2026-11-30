import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  riskAttachmentUrl,
  riskCriteria,
  riskFindingClass,
  riskFindingLabel,
  type RiskCriterionResult,
  type RiskRunDetail,
} from "@/lib/risk-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";

function TextItems({ title, items, empty }: { title: string; items: string[]; empty: string }) {
  return (
    <div>
      <h4 className="text-sm font-semibold">{title}</h4>
      {items.length ? (
        <ul className="mt-2 list-disc space-y-1 pl-5 text-sm leading-6">
          {items.map((item, index) => (
            <li key={`${index}-${item}`}>{item}</li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">{empty}</p>
      )}
    </div>
  );
}

function CriterionDetails({
  item,
  record,
}: {
  item: RiskCriterionResult;
  record: RegisteredUseCase;
}) {
  return (
    <div className="space-y-5 pb-3">
      {item.score && (
        <div className="rounded-md border bg-muted/30 p-3 text-sm leading-6">
          <p className="font-semibold">Skor {item.score.likelihood * item.score.impact}/25 · Kemungkinan {item.score.likelihood}/5 × Dampak {item.score.impact}/5</p>
          <p>Kemungkinan: {item.score.likelihoodRationale}</p>
          <p>Dampak: {item.score.impactRationale}</p>
        </div>
      )}
      <div className="space-y-2 text-sm leading-6">
        <p className="font-medium">{item.riskIndicator || "Indikasi risiko belum dirinci."}</p>
        <p className="whitespace-pre-line text-muted-foreground">
          {item.explanation || "Penjelasan belum tersedia."}
        </p>
      </div>
      <div>
        <h4 className="text-sm font-semibold">Bukti yang dirujuk ({item.evidence.length})</h4>
        {item.evidence.length ? (
          <ul className="mt-2 space-y-3">
            {item.evidence.map((evidence, index) => {
              const attachment =
                evidence.sourceType === "attachment_markdown"
                  ? record.attachments?.find(
                      (file) => file.id === evidence.sourceId && file.kind === "supporting",
                    )
                  : undefined;
              return (
                <li
                  key={`${evidence.sourceId}-${evidence.location}-${index}`}
                  className="min-w-0 rounded-md border bg-background p-3 text-sm"
                >
                  <p className="font-medium">
                    {evidence.sourceType === "registration"
                      ? "Data registrasi"
                      : (attachment?.fileName ?? "Dokumen pendukung")}
                  </p>
                  <p className="mt-1 break-all text-xs text-muted-foreground">
                    {evidence.location} · ID sumber: {evidence.sourceId}
                  </p>
                  <blockquote className="mt-2 whitespace-pre-line border-l-2 border-primary pl-3 leading-6">
                    {evidence.excerpt}
                  </blockquote>
                  {attachment && (
                    <a
                      className="mt-2 inline-flex min-h-10 items-center text-primary underline focus-visible:ring-2 focus-visible:ring-primary"
                      href={riskAttachmentUrl(record.id, attachment.id, "markdown")}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Lihat Markdown sumber
                    </a>
                  )}
                  {evidence.sourceType === "registration" && (
                    <Link
                      className="mt-2 inline-flex min-h-10 items-center text-primary underline focus-visible:ring-2 focus-visible:ring-primary"
                      to="/app/use-cases/$id"
                      params={{ id: record.id }}
                    >
                      Lihat data registrasi
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="mt-2 text-sm text-muted-foreground">Belum ada bukti yang dapat dirujuk.</p>
        )}
      </div>
      <TextItems
        title="Kontrol yang terdokumentasi"
        items={item.mitigationObservations}
        empty="Belum ada kontrol yang tercatat."
      />
      <TextItems
        title="Informasi yang belum tersedia"
        items={item.missingInformation}
        empty="Tidak ada informasi tambahan yang dicatat."
      />
      <TextItems
        title="Rekomendasi mitigasi"
        items={item.recommendations}
        empty="Tidak ada rekomendasi khusus untuk kriteria ini."
      />
    </div>
  );
}

export function RiskAssessmentResults({
  detail,
  record,
}: {
  detail: RiskRunDetail;
  record: RegisteredUseCase;
}) {
  const summary = detail.structuredOutput?.summary;
  const overall = detail.structuredOutput?.overallRecommendations ?? [];
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Ringkasan eksekutif</h3>
        {summary?.executiveSummary ? (
          <p className="mt-3 whitespace-pre-line text-sm leading-7">{summary.executiveSummary}</p>
        ) : (
          <p className="mt-3 text-sm text-muted-foreground">
            Ringkasan eksekutif tidak tersimpan pada run ini.
          </p>
        )}
        {summary?.riskRationale && (
          <p className="mt-3 whitespace-pre-line text-sm leading-6 text-muted-foreground">
            {summary.riskRationale}
          </p>
        )}
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Hasil lima kriteria</h3>
        <Accordion type="multiple" className="mt-3">
          {riskCriteria.map((criterion) => {
            const item = detail.criteria.find((row) => row.criterionId === criterion.id);
            return (
              <AccordionItem key={criterion.id} value={criterion.id}>
                <AccordionTrigger className="min-h-12 gap-3 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span>{criterion.name}</span>
                    <span
                      className={`status ${item ? riskFindingClass(item.findingStatus) : "status-info"}`}
                    >
                      {item ? riskFindingLabel(item.findingStatus) : "Tidak dinilai pada run ini"}
                    </span>
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  {item ? (
                    <CriterionDetails item={item} record={record} />
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Kriteria ini tidak aktif pada versi konfigurasi penilaian tersebut.
                    </p>
                  )}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Rekomendasi keseluruhan</h3>
        <TextItems
          title="Tindak lanjut"
          items={overall}
          empty="Tidak ada rekomendasi keseluruhan yang dicatat."
        />
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Keterbatasan penilaian</h3>
        <TextItems
          title="Batas bukti dan metode"
          items={summary?.assessmentLimitations ?? detail.assessmentLimitations}
          empty="Keterbatasan tidak dirinci pada hasil ini."
        />
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Hasil ini merupakan penilaian awal berdasarkan bukti tersimpan dan memerlukan tinjauan
          manusia. Tidak ditemukannya indikasi dalam bukti yang diperiksa tidak membuktikan bahwa
          sistem aman.
        </p>
      </section>
    </div>
  );
}
