import { Link } from "@tanstack/react-router";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  ethicsCriteria,
  ethicsDisplayText,
  ethicsFindingClass,
  ethicsFindingLabel,
  ethicsRunLabel,
  ethicsScoreHue,
  formatEthicsDate,
  formatEthicsScore,
  type EthicsOverviewItem,
  type EthicsRunDetail,
} from "@/lib/ethics-assessment-api";
import type { RegisteredUseCase } from "@/lib/use-cases-api";
import { riskAttachmentUrl } from "@/lib/risk-assessment-api";

function Items({ title, items, empty }: { title: string; items: string[]; empty: string }) {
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

function ScoreBar({ score, label }: { score: number | null; label: string }) {
  if (score === null) {
    return <p className="text-sm text-muted-foreground">Skor belum dapat ditentukan</p>;
  }
  return (
    <div className="flex min-w-32 items-center gap-2">
      <div
        role="progressbar"
        aria-label={label}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={score}
        className="h-2.5 w-24 overflow-hidden rounded-full bg-muted"
      >
        <div
          className="h-full rounded-full"
          style={{ width: `${score}%`, backgroundColor: `hsl(${ethicsScoreHue(score)} 65% 39%)` }}
        />
      </div>
      <span className="font-semibold tabular-nums">{formatEthicsScore(score)}/100</span>
    </div>
  );
}

const evidenceStatusLabels: Record<string, string> = {
  supported: "Bukti mendukung",
  deficiency_documented: "Kekurangan terdokumentasi",
  not_assessable: "Bukti belum cukup",
  not_applicable: "Tidak berlaku",
};

export function EthicsAssessmentResults({
  detail,
  record,
  scoreProjection,
}: {
  detail: EthicsRunDetail;
  record: RegisteredUseCase;
  scoreProjection?: EthicsOverviewItem["latest"];
}) {
  const summary = detail.structuredOutput?.summary;
  const scoring = detail.scoring;
  const review = scoring?.requiresHumanReview ?? detail.structuredOutput?.requiresHumanReview;
  const projected = scoreProjection?.id === detail.id ? scoreProjection : null;
  const finalScore = projected
    ? projected.scoreStatus === "provisional" ||
      projected.scoreStatus === "insufficient_evidence" ||
      projected.scoreStatus === "invalid"
      ? null
      : (projected.finalOverallScore ?? projected.overallScore ?? null)
    : (scoring?.overallScore ?? null);
  const provisionalScore =
    projected?.scoreStatus === "provisional" ? (projected.provisionalOverallScore ?? null) : null;
  const displayScore = finalScore ?? provisionalScore;
  const scoreIsProvisional = finalScore === null && provisionalScore !== null;
  const measuredAverage =
    projected?.measuredCriteriaAverage ?? scoring?.measuredCriteriaAverage ?? null;
  const measuredCriteriaCount =
    projected?.measuredCriteriaCount ??
    scoring?.scoredCriteriaCount ??
    scoring?.criteria.filter((criterion) => criterion.score !== null).length ??
    0;
  const limitations = projected?.scoringLimitations?.length
    ? projected.scoringLimitations
    : (projected?.missingEvidenceReasons ?? []);
  const hasCriterionProjection = (projected?.criterionScores?.length ?? 0) > 0;
  const incomplete = scoring?.criteria.filter((criterion) => criterion.score === null) ?? [];
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5" aria-label="Skor Etika AI">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h3 className="text-base font-semibold">Skor Etika AI</h3>
            <p className="mt-1 text-xs text-muted-foreground">
              Skor internal berdasarkan rubrik dan bukti pada run ini; bukan sertifikasi atau
              persetujuan regulasi.
            </p>
          </div>
          {displayScore !== null ? (
            <p className="text-right text-3xl font-semibold tabular-nums">
              {scoreIsProvisional && (
                <span className="block text-sm text-muted-foreground">Skor berbasis bukti</span>
              )}
              {formatEthicsScore(displayScore)}
              <span className="text-base text-muted-foreground">/100</span>
            </p>
          ) : (
            <p className="text-sm font-semibold">Skor belum dapat ditentukan</p>
          )}
        </div>
        <dl className="mt-4 grid gap-3 border-t pt-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <div>
            <dt className="text-muted-foreground">Interpretasi skor</dt>
            <dd className="mt-1 font-medium">
              {displayScore === null
                ? "Belum tersedia"
                : scoring?.classification && !scoreIsProvisional
                  ? scoring.classification
                  : displayScore <= 20
                    ? "Sangat Rendah"
                    : displayScore <= 40
                      ? "Rendah"
                      : displayScore <= 60
                        ? "Sedang"
                        : displayScore <= 80
                          ? "Baik"
                          : "Sangat Baik"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status penilaian</dt>
            <dd className="mt-1 font-medium">{ethicsRunLabel(detail.status)}</dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Status skor</dt>
            <dd className="mt-1 font-medium">
              {scoreIsProvisional
                ? "Berdasarkan bukti yang tersedia"
                : finalScore !== null
                  ? "Final"
                  : projected?.scoreStatus === "invalid"
                    ? "Tidak valid"
                    : scoring || projected?.scoreStatus === "insufficient_evidence"
                      ? "Bukti belum cukup"
                      : "Belum tersedia"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Cakupan bukti</dt>
            <dd className="mt-1 font-medium">
              {(projected?.evidenceCoverage ?? scoring?.overallEvidenceCoverage) === null ||
              (projected?.evidenceCoverage ?? scoring?.overallEvidenceCoverage) === undefined
                ? "Belum tersedia"
                : `${formatEthicsScore(projected?.evidenceCoverage ?? scoring?.overallEvidenceCoverage)}%`}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Kelayakan skor</dt>
            <dd className="mt-1 font-medium">
              {projected?.scoringMethodVersion
                ? `${projected.scoredCriteriaCount ?? 0}/9 kriteria · ${projected.eligibleIndicatorCount ?? 0} indikator layak`
                : scoring
                  ? `${scoring.criteria.filter((criterion) => criterion.score !== null).length}/9 kriteria`
                  : "Belum tersedia"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tinjauan manusia</dt>
            <dd className="mt-1 font-medium">
              {review ? "Memerlukan tinjauan" : "Tidak ditandai"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Versi rubrik</dt>
            <dd className="mt-1 font-medium">
              {projected?.rubricVersion || scoring?.rubricVersion
                ? `v${projected?.rubricVersion ?? scoring?.rubricVersion}`
                : "Belum diterapkan"}
            </dd>
          </div>
          <div>
            <dt className="text-muted-foreground">Tanggal penilaian</dt>
            <dd className="mt-1 font-medium">{formatEthicsDate(detail.completedAt)}</dd>
          </div>
        </dl>
        {measuredAverage !== null && (
          <div className="mt-4 rounded-md border px-3 py-2 text-sm">
            <p className="font-medium">
              Rata-rata Kriteria Terukur: {formatEthicsScore(measuredAverage)}/100
            </p>
            <p className="mt-1 text-muted-foreground">
              {measuredCriteriaCount} dari {scoring?.totalCriteriaCount ?? 9} kriteria terukur. Skor
              keseluruhan Etika AI dihitung secara terpisah.
            </p>
          </div>
        )}
        {limitations.length > 0 ? (
          <div className="mt-4 rounded-md bg-muted/50 p-3 text-sm">
            <p className="font-medium">Batas kelayakan skor</p>
            <ul className="mt-1 list-disc pl-5 text-muted-foreground">
              {limitations.map((item, index) => (
                <li key={`${index}-${item}`}>{ethicsDisplayText(item)}</li>
              ))}
            </ul>
          </div>
        ) : !scoring ? (
          <p className="mt-4 text-sm text-muted-foreground">
            Run historis ini hanya memuat hasil kualitatif. Tidak ada skor yang ditetapkan dari
            temuan lama.
          </p>
        ) : displayScore === null ? (
          <div className="mt-4 rounded-md bg-muted/50 p-3 text-sm">
            <p>
              Skor keseluruhan memerlukan skor pada sembilan kriteria dan cakupan bukti minimal{" "}
              {formatEthicsScore(scoring.overallMinCoverage)}%.
            </p>
            {incomplete.length > 0 && (
              <p className="mt-1 text-muted-foreground">
                Kriteria belum memenuhi syarat:{" "}
                {incomplete.map((criterion) => criterion.name).join(", ")}.
              </p>
            )}
          </div>
        ) : null}
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Ringkasan eksekutif</h3>
        <p className="mt-3 whitespace-pre-line text-sm leading-7">
          {summary?.executiveSummary || "Ringkasan eksekutif tidak tersimpan pada penilaian ini."}
        </p>
        <p className="mt-3 text-xs text-muted-foreground">
          Hasil awal dari Penilaian AI. Keputusan memerlukan tinjauan manusia.
        </p>
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Hasil sembilan kriteria</h3>
        <Accordion type="multiple" className="mt-3">
          {ethicsCriteria.map((criterion, index) => {
            const item = detail.criteria.find((row) => row.criterionId === criterion.id);
            const criterionScore = scoring?.criteria.find(
              (row) => row.criterionId === criterion.id,
            );
            const projectedCriterion = projected?.criterionScores?.find(
              (row) => row.criterionId === criterion.id,
            );
            const numericScore = hasCriterionProjection
              ? (projectedCriterion?.score ?? null)
              : (criterionScore?.score ?? null);
            return (
              <AccordionItem key={criterion.id} value={criterion.id}>
                <AccordionTrigger className="min-h-12 gap-3 text-left">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="text-xs text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span>{item?.criterionName || criterion.name}</span>
                    <span
                      className={`status ${item ? ethicsFindingClass(item.status) : "status-info"}`}
                    >
                      {item ? ethicsFindingLabel(item.status) : "Tidak dinilai pada penilaian ini"}
                    </span>
                    {(criterionScore || projectedCriterion) && (
                      <span className="text-sm tabular-nums text-muted-foreground">
                        {numericScore === null
                          ? "Skor belum tersedia"
                          : `${formatEthicsScore(numericScore)}/100${projectedCriterion?.scoreStatus === "provisional" ? " · Berbasis bukti" : ""}`}
                      </span>
                    )}
                  </span>
                </AccordionTrigger>
                <AccordionContent>
                  {item ? (
                    <div className="space-y-5 pb-3">
                      {(criterionScore || projectedCriterion) && (
                        <div className="rounded-md border bg-muted/30 p-3">
                          <ScoreBar
                            score={numericScore}
                            label={`Skor ${criterionScore?.name ?? item.criterionName ?? criterion.name}`}
                          />
                          <p className="mt-2 text-xs text-muted-foreground">
                            Cakupan bukti:{" "}
                            {(projectedCriterion?.evidenceCoverage ??
                              criterionScore?.evidenceCoverage) === null ||
                            (projectedCriterion?.evidenceCoverage ??
                              criterionScore?.evidenceCoverage) === undefined
                              ? "belum tersedia"
                              : `${formatEthicsScore(projectedCriterion?.evidenceCoverage ?? criterionScore?.evidenceCoverage)}%`}
                            {projectedCriterion?.scoreStatus === "provisional"
                              ? " · Skor berbasis bukti"
                              : ""}
                            {numericScore === null && scoring
                              ? ` · Ambang minimal rubrik: ${formatEthicsScore(scoring.criterionMinCoverage)}%`
                              : ""}
                          </p>
                          {criterionScore && (
                            <>
                              <h4 className="mt-4 text-sm font-semibold">Rating indikator</h4>
                              <ul className="mt-2 divide-y">
                                {criterionScore.indicators.map((indicator) => (
                                  <li key={indicator.indicatorId} className="py-3 text-sm">
                                    <div className="flex flex-wrap items-start justify-between gap-2">
                                      <p className="font-medium">
                                        {indicator.name}{" "}
                                        <span className="text-xs font-normal text-muted-foreground">
                                          · Bobot {indicator.weight}
                                        </span>
                                      </p>
                                      <span className="font-medium tabular-nums">
                                        {indicator.rating === null
                                          ? indicator.applicable === false
                                            ? "Tidak berlaku"
                                            : "Belum dapat dinilai"
                                          : `${indicator.rating}/4`}
                                      </span>
                                    </div>
                                    <p className="mt-1 text-xs text-muted-foreground">
                                      {evidenceStatusLabels[indicator.evidenceStatus] ??
                                        "Belum dinilai"}
                                      {indicator.requiresHumanReview
                                        ? " · Memerlukan tinjauan manusia"
                                        : ""}
                                    </p>
                                    {indicator.rationale && (
                                      <p className="mt-2 whitespace-pre-line leading-6">
                                        {indicator.rationale}
                                      </p>
                                    )}
                                    {indicator.evidenceReferences.length > 0 && (
                                      <ul className="mt-2 list-disc pl-5 text-xs text-muted-foreground">
                                        {indicator.evidenceReferences.map((evidence, index) => (
                                          <li key={`${indicator.indicatorId}-${index}`}>
                                            {evidence.sourceType === "registration"
                                              ? "Data registrasi"
                                              : "Dokumen pendukung"}{" "}
                                            · {evidence.location}
                                          </li>
                                        ))}
                                      </ul>
                                    )}
                                  </li>
                                ))}
                              </ul>
                            </>
                          )}
                        </div>
                      )}
                      <div>
                        <h4 className="text-sm font-semibold">Penjelasan</h4>
                        <p className="mt-2 whitespace-pre-line text-sm leading-6">
                          {item.explanation}
                        </p>
                      </div>
                      <Items
                        title="Masalah etika yang teridentifikasi"
                        items={item.ethicalConcernIndicators}
                        empty="Tidak ada masalah yang dicatat."
                      />
                      <div>
                        <h4 className="text-sm font-semibold">
                          Bukti pendukung ({item.evidence.length})
                        </h4>
                        {item.evidence.length ? (
                          <ul className="mt-2 space-y-3">
                            {item.evidence.map((evidence, evidenceIndex) => {
                              const attachment =
                                evidence.sourceType === "attachment_markdown"
                                  ? record.attachments?.find(
                                      (file) =>
                                        file.id === evidence.sourceId && file.kind === "supporting",
                                    )
                                  : undefined;
                              return (
                                <li
                                  key={`${evidence.sourceId}-${evidence.location}-${evidenceIndex}`}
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
                                      Lihat data registrasi saat ini
                                    </Link>
                                  )}
                                </li>
                              );
                            })}
                          </ul>
                        ) : (
                          <p className="mt-2 text-sm text-muted-foreground">
                            Belum ada bukti yang dapat dirujuk.
                          </p>
                        )}
                      </div>
                      <Items
                        title="Pengamanan yang terdokumentasi"
                        items={item.documentedControls}
                        empty="Belum ada pengamanan yang dicatat."
                      />
                      <Items
                        title="Informasi yang belum tersedia"
                        items={item.missingInformation}
                        empty="Tidak ada informasi tambahan yang dicatat."
                      />
                      <Items
                        title="Rekomendasi"
                        items={item.recommendations}
                        empty="Tidak ada rekomendasi khusus untuk kriteria ini."
                      />
                    </div>
                  ) : (
                    <p className="text-sm text-muted-foreground">
                      Kriteria ini tidak tersedia pada hasil tersimpan.
                    </p>
                  )}
                </AccordionContent>
              </AccordionItem>
            );
          })}
        </Accordion>
      </section>
      <section className="rounded-md border bg-card p-5">
        <h3 className="text-base font-semibold">Metodologi Penilaian</h3>
        {!scoring ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Rubrik kuantitatif belum digunakan pada run historis ini.
          </p>
        ) : scoring.calculationMethod !== "ethics_weighted_v1" ? (
          <p className="mt-2 text-sm text-muted-foreground">
            Penjelasan metode untuk versi rubrik ini belum tersedia.
          </p>
        ) : (
          <div className="mt-3 space-y-2 text-sm leading-6">
            <p>
              Rubrik v{scoring.rubricVersion} memberi rating indikator dari 0 sampai 4. Bobot tiap
              indikator terlihat pada rincian kriteria.
            </p>
            <ul className="list-disc pl-5">
              {scoring.ratingLevels.map((level) => (
                <li key={level.rating}>
                  {level.rating}: {level.description}
                </li>
              ))}
            </ul>
            <p>
              Skor kriteria = 100 × jumlah (rating × bobot) ÷ (4 × jumlah bobot indikator yang
              dinilai). Cakupan bukti = 100 × jumlah bobot indikator yang dinilai ÷ jumlah bobot
              indikator yang berlaku.
            </p>
            <p>
              Skor kriteria final diterbitkan jika cakupan minimal{" "}
              {formatEthicsScore(scoring.criterionMinCoverage)}%. Skor keseluruhan final adalah
              rata-rata sembilan skor kriteria sebelum pembulatan dan diterbitkan hanya jika
              semuanya tersedia serta cakupan keseluruhan minimal{" "}
              {formatEthicsScore(scoring.overallMinCoverage)}%.
            </p>
            {projected?.scoringMethodVersion && (
              <p>
                Skor berbasis bukti pada run ini mengikuti metode {projected.scoringMethodVersion}. Batas
                kelayakannya tercatat pada hasil penilaian di atas.
              </p>
            )}
            <p>
              Informasi yang belum cukup berstatus belum dapat dinilai dan tidak dihitung sebagai
              rating 0. Tinjauan manusia tetap diperlukan bila ditandai, terlepas dari skor.
            </p>
            <p className="text-xs text-muted-foreground">
              Interpretasi skor internal: 0–20 Sangat Rendah; &gt;20–40 Rendah; &gt;40–60 Sedang;
              &gt;60–80 Baik; &gt;80–100 Sangat Baik.
            </p>
          </div>
        )}
      </section>
      <section className="rounded-md border bg-card p-5">
        <Items
          title="Rekomendasi keseluruhan"
          items={detail.structuredOutput?.overallRecommendations ?? []}
          empty="Tidak ada rekomendasi keseluruhan yang dicatat."
        />
      </section>
      <section className="rounded-md border bg-card p-5">
        <Items
          title="Keterbatasan penilaian"
          items={summary?.assessmentLimitations ?? detail.assessmentLimitations ?? []}
          empty="Keterbatasan tidak dirinci pada hasil ini."
        />
        <p className="mt-4 text-xs leading-5 text-muted-foreground">
          Ketiadaan temuan dalam bukti yang diperiksa tidak membuktikan kepatuhan etika.
        </p>
      </section>
    </div>
  );
}
