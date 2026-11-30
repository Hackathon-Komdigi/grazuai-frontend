import { useState } from "react";
import { Link } from "@tanstack/react-router";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  LabelList,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import { ChartContainer, ChartTooltip } from "@/components/ui/chart";
import { Button } from "@/components/ui/button";
import { formatEthicsDate, type EthicsOverview } from "@/lib/ethics-assessment-api";
import {
  criterionDisplayScore,
  ethicsChartData,
  scoreChartColor,
  type CriterionSort,
} from "@/lib/ethics-dashboard-charts";

type Analytics = Pick<
  EthicsOverview,
  "statistics" | "criteria" | "repeatedConcerns" | "trend" | "comparisons"
>;

const shortNames: Record<string, string> = {
  ethics_06: "Akuntabilitas",
  ethics_07: "Data Pribadi",
  ethics_08: "Keberlanjutan",
  ethics_09: "Kekayaan Int.",
};
function comparisonScore(item: Analytics["comparisons"][number]) {
  if (item.latest?.scoreStatus === "provisional")
    return item.latest.provisionalOverallScore ?? null;
  if (
    item.latest?.scoreStatus === "insufficient_evidence" ||
    item.latest?.scoreStatus === "invalid"
  )
    return null;
  return (
    item.latest?.finalOverallScore ??
    item.latest?.overallScore ??
    item.latest?.provisionalOverallScore ??
    null
  );
}

export function EthicsDashboardAnalytics({ data }: { data: Analytics }) {
  const [sort, setSort] = useState<CriterionSort>("findings");
  const [trendMode, setTrendMode] = useState<"score" | "activity">("score");
  const { ordered, ranked, unavailable, axisDomain, scoreMode } = ethicsChartData(
    data.criteria,
    sort,
  );
  const top = [...data.criteria]
    .filter((item) => item.findingCount > 0)
    .sort((a, b) => b.findingCount - a.findingCount || a.criterionId.localeCompare(b.criterionId))
    .slice(0, 3);
  const insufficient = data.criteria.filter((item) => item.insufficientEvidenceCount > 0);
  const hasTrendScores = data.trend.some((point) => point.averageScore !== null);
  const showTrendScore = trendMode === "score" && hasTrendScores;
  const trendRunCount = data.trend.reduce((sum, point) => sum + point.completed, 0);

  return (
    <>
      <section
        aria-label="Ringkasan analitik penilaian etika"
        className="grid gap-3 grid-cols-2 xl:grid-cols-4"
      >
        {[
          [
            "Total Temuan Etika",
            data.statistics.concerns,
            "Jumlah butir temuan dalam hasil kriteria pada run terbaru yang selesai.",
          ],
          [
            "Kriteria dengan Temuan",
            data.statistics.criteriaWithFindings,
            "Jumlah nilai etika yang memiliki setidaknya satu butir temuan.",
          ],
          [
            "Belum Dinilai",
            data.statistics.notAssessed,
            "Use case tanpa proses Penilaian Etika AI.",
          ],
          [
            "Penilaian Gagal",
            data.statistics.failed,
            "Use case dengan proses penilaian terbaru berstatus gagal.",
          ],
        ].map(([label, value, explanation], index) => (
          <div
            key={label}
            title={String(explanation)}
            className="rounded-md border bg-card px-4 py-3"
          >
            <p className="text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-xl font-semibold tabular-nums">
              {index < 2 && data.statistics.completed === 0 ? "—" : value}
            </p>
          </div>
        ))}
      </section>

      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold">Analisis 9 Nilai Etika AI</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {scoreMode
                ? "Perbandingan Skor Berdasarkan Nilai Etika"
                : "Distribusi Temuan Berdasarkan Nilai Etika"}
            </p>
          </div>
          <div role="group" aria-label="Urutan nilai etika" className="flex flex-wrap gap-1">
            <Button
              size="sm"
              variant={sort === "findings" ? "secondary" : "ghost"}
              aria-pressed={sort === "findings"}
              onClick={() => setSort("findings")}
            >
              Temuan terbanyak
            </Button>
            <Button
              size="sm"
              variant={sort === "highest_score" ? "secondary" : "ghost"}
              aria-pressed={sort === "highest_score"}
              onClick={() => setSort("highest_score")}
            >
              Skor tertinggi
            </Button>
            <Button
              size="sm"
              variant={sort === "lowest_score" ? "secondary" : "ghost"}
              aria-pressed={sort === "lowest_score"}
              onClick={() => setSort("lowest_score")}
            >
              Skor terendah
            </Button>
          </div>
        </div>
        {data.statistics.completed === 0 ? (
          <p className="mt-5 text-sm text-muted-foreground">
            Belum ada hasil penilaian selesai pada data yang dipilih.
          </p>
        ) : (
          <>
            {ranked.length ? (
              <div className="mt-4 min-w-0">
                <ChartContainer
                  config={{
                    findingCount: { label: "Butir temuan", color: "var(--chart-2)" },
                    displayScore: { label: "Rata-rata skor", color: "var(--chart-2)" },
                  }}
                  className="w-full aspect-auto"
                  style={{ height: Math.max(160, ranked.length * 42 + 42) }}
                  role="img"
                  aria-label={
                    scoreMode
                      ? `Diagram batang skor ${sort === "highest_score" ? "tertinggi" : "terendah"} pada nilai etika AI, skala 0 sampai 100`
                      : "Diagram batang temuan pada sembilan nilai etika AI"
                  }
                >
                  <BarChart
                    accessibilityLayer
                    data={ranked}
                    layout="vertical"
                    margin={{ top: 4, right: 48, bottom: 4, left: 0 }}
                  >
                    <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                    <XAxis
                      type="number"
                      domain={[axisDomain[0], axisDomain[1]]}
                      allowDecimals={scoreMode}
                    />
                    <YAxis
                      type="category"
                      dataKey="criterionId"
                      width={120}
                      tickLine={false}
                      axisLine={false}
                      fontSize={11}
                      tickFormatter={(id: string) => {
                        const item = data.criteria.find(
                          (criterion) => criterion.criterionId === id,
                        );
                        return shortNames[id] ?? item?.name ?? id;
                      }}
                    />
                    <ChartTooltip
                      cursor={false}
                      content={({ active, payload }) => {
                        if (!active || !payload?.length) return null;
                        const item = payload[0]?.payload as Analytics["criteria"][number];
                        return (
                          <div className="rounded-md border bg-background p-3 text-xs shadow-sm">
                            <p className="font-medium">{item.name}</p>
                            {scoreMode ? (
                              <>
                                <p>
                                  Rata-rata skor:{" "}
                                  {new Intl.NumberFormat("id-ID", {
                                    maximumFractionDigits: 1,
                                  }).format(criterionDisplayScore(item).value!)}
                                  /100
                                </p>
                                <p>
                                  {criterionDisplayScore(item).status === "provisional"
                                    ? "Skor berbasis bukti"
                                    : "Skor final"}{" "}
                                  · {criterionDisplayScore(item).count} penilaian
                                </p>
                              </>
                            ) : (
                              <>
                                <p>Butir temuan: {item.findingCount}</p>
                                <p>Use case dinilai: {item.assessedUseCases}</p>
                              </>
                            )}
                          </div>
                        );
                      }}
                    />
                    <Bar
                      dataKey={scoreMode ? "displayScore" : "findingCount"}
                      fill="var(--color-findingCount)"
                      radius={[0, 4, 4, 0]}
                    >
                      {ranked.map((item) => (
                        <Cell
                          key={item.criterionId}
                          fill={scoreMode ? scoreChartColor(item.displayScore!) : "var(--chart-2)"}
                        />
                      ))}
                      <LabelList
                        dataKey={scoreMode ? "displayScore" : "findingCount"}
                        position="right"
                        className="fill-foreground"
                        fontSize={11}
                        formatter={(value: number) =>
                          scoreMode
                            ? new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(
                                value,
                              )
                            : value
                        }
                      />
                    </Bar>
                  </BarChart>
                </ChartContainer>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">
                Belum ada nilai etika dengan skor sah pada data yang dipilih.
              </p>
            )}
            <p className="mt-2 text-xs text-muted-foreground">
              {scoreMode
                ? "Skor memakai skala 0–100. Skor final ditampilkan bila ada; skor berbasis bukti ditandai secara terpisah. Nilai tanpa skor tidak diberi angka."
                : "Angka menunjukkan butir temuan yang tersimpan. Sumbu mengikuti jumlah temuan tertinggi."}
            </p>
            {unavailable.length > 0 && (
              <p className="mt-2 text-xs text-muted-foreground">
                Skor belum tersedia: {unavailable.map((item) => item.name).join(", ")}.
              </p>
            )}
          </>
        )}
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-xs">
            <caption className="sr-only">Metrik per nilai etika AI</caption>
            <thead className="border-y bg-muted/40">
              <tr>
                <th className="px-3 py-2 font-medium">Nilai etika</th>
                <th
                  className="px-3 py-2 text-right font-medium"
                  title="Rata-rata hanya dari skor kriteria yang sah."
                >
                  Rata-rata skor
                </th>
                <th
                  className="px-3 py-2 text-right font-medium"
                  title="Rata-rata dari penilaian dengan data cakupan bukti."
                >
                  Cakupan bukti
                </th>
                <th
                  title="Jumlah butir ethicalConcernIndicators."
                  className="px-3 py-2 text-right font-medium"
                >
                  Temuan
                </th>
                <th
                  title="Use case dengan status potensi masalah etika."
                  className="px-3 py-2 text-right font-medium"
                >
                  Potensi masalah
                </th>
                <th
                  title="Use case dengan status bukti belum cukup."
                  className="px-3 py-2 text-right font-medium"
                >
                  Bukti kurang
                </th>
                <th
                  title="Use case dengan sedikitnya satu kontrol terdokumentasi."
                  className="px-3 py-2 text-right font-medium"
                >
                  Ada kontrol
                </th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {ordered.map((item) => (
                <tr key={item.criterionId}>
                  <th scope="row" className="px-3 py-2 font-medium">
                    {item.name}
                  </th>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {criterionDisplayScore(item).value === null
                      ? "—"
                      : new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(
                          criterionDisplayScore(item).value!,
                        )}
                    {criterionDisplayScore(item).status === "provisional" && (
                      <span className="ml-1 text-muted-foreground">(berbasis bukti)</span>
                    )}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.evidenceCoverage === null
                      ? "—"
                      : `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(item.evidenceCoverage)}%`}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{item.findingCount}</td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.potentialConcernCount}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.insufficientEvidenceCount}
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    {item.documentedSafeguardsCount}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-base font-semibold">Ringkasan Perhatian Etika</h2>
          {top.length ? (
            <ol className="mt-3 space-y-2 text-sm">
              {top.map((item) => (
                <li key={item.criterionId} className="flex justify-between gap-3">
                  <span>{item.name}</span>
                  <span className="shrink-0 font-medium tabular-nums">
                    {item.findingCount} temuan
                  </span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="mt-3 text-sm text-muted-foreground">
              Belum ada temuan pada hasil yang dipilih.
            </p>
          )}
          <p className="mt-4 text-sm">
            {data.statistics.needsReview} use case memerlukan tinjauan manusia.
          </p>
          <p className="mt-2 text-sm text-muted-foreground">
            Bukti belum cukup:{" "}
            {insufficient.length
              ? insufficient.map((item) => item.name).join(", ")
              : "tidak tercatat pada hasil yang dipilih"}
            .
          </p>
          <h3 className="mt-4 text-sm font-medium">Perhatian yang berulang</h3>
          {data.repeatedConcerns.length ? (
            <ul className="mt-2 space-y-2 text-sm text-muted-foreground">
              {data.repeatedConcerns.map((item) => (
                <li key={item.text} className="break-words">
                  {item.text} <span className="font-medium">({item.count} kali)</span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              Belum ada butir perhatian dengan teks yang sama pada hasil yang dipilih.
            </p>
          )}
        </section>
        <section className="rounded-md border bg-card p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold">Tren Penilaian Etika AI</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {trendRunCount} penilaian selesai · {data.trend.length} tanggal penilaian
              </p>
            </div>
            <div role="group" aria-label="Tampilan tren" className="flex gap-1">
              <Button size="sm" variant={showTrendScore ? "secondary" : "ghost"}
                aria-pressed={showTrendScore} disabled={!hasTrendScores}
                onClick={() => setTrendMode("score")}>Skor etika</Button>
              <Button size="sm" variant={!showTrendScore ? "secondary" : "ghost"}
                aria-pressed={!showTrendScore} onClick={() => setTrendMode("activity")}>Aktivitas</Button>
            </div>
          </div>
          {data.trend.length === 0 ? (
            <p className="mt-3 text-sm text-muted-foreground">
              Belum ada penilaian selesai untuk use case dalam filter ini.
            </p>
          ) : (
            <>
              <ChartContainer
                config={{
                  averageScore: { label: "Rata-rata skor", color: "var(--chart-2)" },
                  completed: { label: "Selesai", color: "var(--chart-2)" },
                  findings: { label: "Temuan", color: "#d97706" },
                  requiresReview: { label: "Tinjauan", color: "#475569" },
                }}
                className="mt-4 h-56 w-full aspect-auto"
                role="img"
                aria-label={showTrendScore ? "Tren skor etika berdasarkan tanggal selesai" : "Tren aktivitas penilaian etika berdasarkan tanggal selesai"}
              >
                <LineChart
                  accessibilityLayer
                  data={data.trend}
                  margin={{ top: 8, right: 12, bottom: 0, left: -24 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="date" tickLine={false} axisLine={false} fontSize={10} />
                  <YAxis domain={showTrendScore ? [0, 100] : [0, "auto"]} allowDecimals={showTrendScore}
                    tickLine={false} axisLine={false} fontSize={10} />
                  <ChartTooltip
                    content={({ active, payload, label }) =>
                      active && payload?.length ? (
                        <div className="rounded-md border bg-background p-3 text-xs shadow-sm">
                          <p className="font-medium">{label}</p>
                          {payload.map((entry) => (
                            <p key={entry.dataKey}>
                              {entry.name}: {entry.value}{entry.dataKey === "averageScore" ? "/100" : ""}
                            </p>
                          ))}
                          {showTrendScore && <p className="mt-1 text-muted-foreground">{payload[0]?.payload?.scoredCount ?? 0} penilaian dengan skor</p>}
                        </div>
                      ) : null
                    }
                  />
                  {showTrendScore ? (
                    <Line type="monotone" dataKey="averageScore" name="Rata-rata skor"
                      stroke="var(--color-averageScore)" strokeWidth={2.5} connectNulls={false}
                      dot={{ r: 4, strokeWidth: 2, fill: "var(--background)" }} activeDot={{ r: 6 }} />
                  ) : (
                    <>
                      <Line type="monotone" dataKey="completed" name="Selesai"
                        stroke="var(--color-completed)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="findings" name="Temuan"
                        stroke="var(--color-findings)" strokeWidth={2} dot={{ r: 3 }} />
                      <Line type="monotone" dataKey="requiresReview" name="Tinjauan"
                        stroke="var(--color-requiresReview)" strokeWidth={2} dot={{ r: 3 }} />
                    </>
                  )}
                </LineChart>
              </ChartContainer>
              <p className="mt-2 text-xs text-muted-foreground">
                {showTrendScore
                  ? "Rata-rata skor 0–100 dari seluruh run selesai pada tiap tanggal."
                  : "Jumlah penilaian selesai, temuan, dan tinjauan manusia per tanggal."}
              </p>
              {data.trend.length === 1 && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Ini titik awal. Perubahan skor akan terlihat setelah ada penilaian pada tanggal lain.
                </p>
              )}
              <table className="sr-only">
                <caption className="sr-only">Riwayat seluruh penilaian selesai per tanggal</caption>
                <thead>
                  <tr className="border-b text-left">
                    <th className="py-2">Tanggal selesai</th>
                    <th className="py-2 text-right">Selesai</th>
                    <th className="py-2 text-right">Temuan</th>
                    <th className="py-2 text-right">Tinjauan</th>
                    <th className="py-2 text-right">Rata-rata skor</th>
                    <th className="py-2 text-right">Penilaian dengan skor</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {data.trend.map((point) => (
                    <tr key={point.date}>
                      <td className="py-2">{point.date}</td>
                      <td className="py-2 text-right">{point.completed}</td>
                      <td className="py-2 text-right">{point.findings}</td>
                      <td className="py-2 text-right">{point.requiresReview}</td>
                      <td className="py-2 text-right">{point.averageScore === null ? "—" : `${point.averageScore}/100`}</td>
                      <td className="py-2 text-right">{point.scoredCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Riwayat memakai seluruh run selesai dari use case yang lolos filter; maksimal 90 tanggal terbaru.
          </p>
        </section>
      </div>

      <section className="rounded-md border bg-card p-5">
        <h2 className="text-base font-semibold">Perbandingan Penilaian Etika Antar Use Case</h2>
        {!data.comparisons.length ? (
          <p className="mt-3 text-sm text-muted-foreground">
            Belum ada hasil selesai untuk dibandingkan.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[850px] text-left text-sm">
              <caption className="sr-only">
                Lima use case dengan temuan terbanyak pada hasil terbaru
              </caption>
              <thead className="border-y bg-muted/40">
                <tr>
                  <th className="px-3 py-2">Produk AI</th>
                  <th className="px-3 py-2">Organisasi</th>
                  <th className="px-3 py-2 text-right">Skor etika</th>
                  <th className="px-3 py-2 text-right">Cakupan bukti</th>
                  <th className="px-3 py-2 text-right">Temuan</th>
                  <th className="px-3 py-2">Tinjauan manusia</th>
                  <th className="px-3 py-2">Tanggal</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data.comparisons.map((item) => (
                  <tr key={item.id}>
                    <td className="px-3 py-2">
                      <Link
                        to="/app/ethics/$id"
                        params={{ id: item.id }}
                        className="text-primary hover:underline focus-visible:rounded-sm focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        {item.title}
                      </Link>
                    </td>
                    <td className="px-3 py-2">{item.organizationName}</td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">
                      {comparisonScore(item) === null ? (
                        "—"
                      ) : (
                        <span
                          className="inline-block rounded-md border px-2 py-1 text-foreground"
                          title={
                            item.latest?.scoreStatus === "provisional"
                              ? "Skor berdasarkan bukti yang tersedia"
                              : item.latest?.scoreClassification
                          }
                          style={{
                            borderColor: scoreChartColor(comparisonScore(item)!),
                            backgroundColor: `color-mix(in srgb, ${scoreChartColor(comparisonScore(item)!)} 16%, transparent)`,
                          }}
                        >
                          {new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(
                            comparisonScore(item)!,
                          )}{" "}
                          / 100
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {item.latest?.evidenceCoverage === null ||
                      item.latest?.evidenceCoverage === undefined
                        ? "—"
                        : `${new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(item.latest.evidenceCoverage)}%`}
                    </td>
                    <td className="px-3 py-2 text-right">{item.latest?.concernsCount ?? "—"}</td>
                    <td className="px-3 py-2">
                      {item.latest?.requiresHumanReview ? "Memerlukan tinjauan" : "Tidak ditandai"}
                    </td>
                    <td className="px-3 py-2">{formatEthicsDate(item.latest?.completedAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
