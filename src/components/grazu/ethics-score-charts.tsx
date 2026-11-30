import { ethicsCriteria, ethicsDisplayText, type EthicsOverview } from "@/lib/ethics-assessment-api";
import {
  criterionDisplayScore,
  scoreChartColor,
  selectDashboardScore,
} from "@/lib/ethics-dashboard-charts";

const shortNames: Record<string, string> = {
  ethics_06: "Akuntabilitas",
  ethics_07: "Data Pribadi",
  ethics_08: "Lingkungan",
  ethics_09: "Kekayaan Int.",
};
const levels = [20, 40, 60, 80, 100];
const formatter = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });
const format = (value: number) => formatter.format(value);

function scoreBand(score: number) {
  if (score <= 20) return "Sangat Rendah";
  if (score <= 40) return "Rendah";
  if (score <= 60) return "Sedang";
  if (score <= 80) return "Baik";
  return "Sangat Baik";
}

function donutGradient(score: number) {
  const stops = [0, 20, 40, 60, 80, 100]
    .filter((level) => level < score)
    .map((level) => `${scoreChartColor(level)} ${level}%`);
  stops.push(`${scoreChartColor(score)} ${score}%`);
  return `conic-gradient(from 0deg, ${stops.join(", ")})`;
}

export function EthicsScoreCharts({ data }: { data: EthicsOverview }) {
  const finalScore = data.scoreSummary.averageScore;
  const provisionalScore = data.scoreSummary.averageProvisionalScore ?? null;
  const selectedScore = selectDashboardScore(data.scoreSummary);
  const score = selectedScore.value;
  const measuredCriteriaCount = data.criteria.reduce(
    (sum, criterion) => sum + criterion.eligibleCount,
    0,
  );
  const criteria = ethicsCriteria.map((official) => {
    const result = data.criteria.find((item) => item.criterionId === official.id);
    return {
      id: official.id,
      name: result?.name ?? official.name,
      score: result
        ? criterionDisplayScore(result)
        : { value: null, status: "unavailable" as const, count: 0 },
    };
  });
  const availableCount = criteria.filter((item) => item.score.value !== null).length;
  const reason = data.items.find(
    (item) => item.latest?.status === "completed" && item.latest.missingEvidenceReasons?.length,
  );
  const center = 250;
  const radius = 142;
  const point = (index: number, value: number) => {
    const angle = -Math.PI / 2 + (2 * Math.PI * index) / 9;
    return {
      x: center + (Math.cos(angle) * radius * value) / 100,
      y: center + (Math.sin(angle) * radius * value) / 100,
    };
  };
  const points = (value: number) =>
    criteria
      .map((_, index) => {
        const coordinate = point(index, value);
        return `${coordinate.x},${coordinate.y}`;
      })
      .join(" ");
  const allAvailable = availableCount === 9;

  return (
    <div className="grid items-stretch gap-5 lg:grid-cols-2">
      <section className="flex min-w-0 flex-col rounded-md border bg-card p-5">
        <h2 className="text-base font-semibold">
          {selectedScore.kind === "measured"
            ? "Rata-rata Kriteria Terukur"
            : "Rata-rata Skor Etika AI"}
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          {selectedScore.kind === "final"
            ? "Rata-rata dari penilaian terbaru dengan skor final yang sah."
            : selectedScore.kind === "provisional"
              ? "Rata-rata skor berdasarkan bukti yang tersedia pada penilaian terbaru."
              : selectedScore.kind === "measured"
                ? "Rata-rata kriteria yang memiliki skor sah pada penilaian terbaru. Ini belum menjadi skor keseluruhan sembilan nilai."
                : "Skor numerik belum tersedia pada penilaian terbaru yang dipilih."}
        </p>
        <div className="flex flex-1 flex-col items-center justify-center py-5">
          <div
            className="relative size-48 shrink-0 rounded-full bg-muted sm:size-52"
            role="img"
            aria-label={
              score === null
                ? "Skor keseluruhan belum tersedia"
                : selectedScore.kind === "measured"
                  ? `Rata-rata kriteria terukur ${format(score)} dari 100`
                  : `Rata-rata skor etika ${selectedScore.kind === "provisional" ? "berdasarkan bukti yang tersedia" : "final"} ${format(score)} dari 100`
            }
            title="Busur menunjukkan posisi skor pada skala 0–100, bukan proporsi use case yang patuh."
          >
            {score !== null && score > 0 && (
              <div
                className="absolute inset-0 rounded-full"
                style={{
                  background: donutGradient(score),
                  maskImage: `conic-gradient(#000 0% ${score}%, transparent ${score}% 100%)`,
                }}
              />
            )}
            <div className="absolute inset-[15px] flex flex-col items-center justify-center rounded-full bg-card text-center shadow-sm sm:inset-4">
              {score === null ? (
                <span className="max-w-32 text-sm font-medium">
                  Skor keseluruhan belum tersedia
                </span>
              ) : (
                <>
                  <span className="text-4xl font-semibold tabular-nums">{format(score)}</span>
                  <span className="text-xs text-muted-foreground">dari 100</span>
                </>
              )}
            </div>
          </div>
          {score !== null && (
            <>
              <p className="mt-3 flex items-center gap-2 text-sm font-semibold">
                <span
                  className="size-2.5 rounded-full"
                  style={{ backgroundColor: scoreChartColor(score) }}
                />
                {selectedScore.kind === "measured" ? "Kriteria terukur" : scoreBand(score)}
                {selectedScore.kind === "provisional" && " · Berbasis bukti"}
              </p>
              <p className="mt-2 text-center text-xs text-muted-foreground">
                {selectedScore.kind === "measured"
                  ? `${measuredCriteriaCount} dari ${selectedScore.assessmentCount * 9} kriteria terukur dalam ${selectedScore.assessmentCount} penilaian.`
                  : `Berdasarkan ${selectedScore.assessmentCount} penilaian dengan skor ${selectedScore.kind === "provisional" ? "berbasis bukti" : "final"}.`}
              </p>
            </>
          )}
          {data.scoreSummary.averageEvidenceCoverage !== null && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Cakupan bukti rata-rata: {format(data.scoreSummary.averageEvidenceCoverage)}% dari{" "}
              {data.scoreSummary.coverageAssessmentCount} penilaian dengan data cakupan.
            </p>
          )}
          {finalScore !== null && provisionalScore !== null && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              Rata-rata skor berbasis bukti: {format(provisionalScore)}/100 dari{" "}
              {data.scoreSummary.provisionalAssessmentCount ?? 0} penilaian terpisah.
            </p>
          )}
          {data.scoreSummary.incompleteAssessmentCount > 0 && (
            <p className="mt-2 text-center text-xs text-muted-foreground">
              {data.scoreSummary.incompleteAssessmentCount} penilaian selesai belum memiliki skor
              final keseluruhan.
            </p>
          )}
          {(score === null || selectedScore.kind === "measured") &&
            reason?.latest?.missingEvidenceReasons?.[0] && (
              <p className="mt-2 max-w-sm text-center text-xs text-muted-foreground">
                {reason.title}: {ethicsDisplayText(reason.latest.missingEvidenceReasons[0])}
              </p>
            )}
        </div>
      </section>

      <section className="flex min-w-0 flex-col rounded-md border bg-card p-5">
        <h2 className="text-base font-semibold">Profil 9 Nilai Etika AI</h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Skala 0–100. Indikator tanpa rating berbukti dihitung 0 pada skor berbasis bukti.
        </p>
        <p className="mt-2 text-sm font-medium tabular-nums">
          {availableCount} dari 9 nilai memiliki skor
        </p>
        {criteria.some((item) => item.score.status === "provisional") && (
          <p className="mt-2 text-xs text-muted-foreground">
            Skor berbasis bukti mengukur dukungan dari data yang tersedia, bukan keputusan etika final.
            Sajikan bukti lebih lanjut agar asesmen lebih komprehensif dan skor dapat meningkat.
          </p>
        )}
        <div className="relative mx-auto w-full max-w-[440px]">
          <svg
            viewBox="0 0 500 500"
            className="block w-full"
            role="img"
            aria-labelledby="ethics-radar-title ethics-radar-description"
          >
            <title id="ethics-radar-title">Profil 9 Nilai Etika AI</title>
            <desc id="ethics-radar-description">
              {availableCount} dari 9 nilai memiliki skor. Cincin menunjukkan skala 0 sampai 100.
              Titik hijau kebiruan menunjukkan skor yang tersedia; titik abu-abu berarti skor belum
              tersedia.
            </desc>
            {[...levels].reverse().map((level) => (
              <polygon
                key={`fill-${level}`}
                points={points(level)}
                fill={scoreChartColor(level)}
                fillOpacity="0.08"
              />
            ))}
            {levels.map((level) => (
              <g key={level}>
                <polygon
                  points={points(level)}
                  fill="none"
                  stroke={scoreChartColor(level)}
                  strokeOpacity="0.85"
                  strokeWidth={level === 100 ? 2.5 : 1.5}
                />
                <text
                  x={center + 5}
                  y={center - (radius * level) / 100 - 3}
                  fill={scoreChartColor(level)}
                  fontSize="12"
                >
                  {level}
                </text>
              </g>
            ))}
            <circle cx={center} cy={center} r="3" fill={scoreChartColor(0)}>
              <title>0 dari 100</title>
            </circle>
            {criteria.map((item, index) => {
              const edge = point(index, 100);
              const label = point(index, 128);
              return (
                <g key={item.id}>
                  <line
                    x1={center}
                    y1={center}
                    x2={edge.x}
                    y2={edge.y}
                    stroke="currentColor"
                    strokeOpacity="0.24"
                    className="text-foreground"
                  />
                  <text
                    x={label.x}
                    y={label.y}
                    textAnchor="middle"
                    dominantBaseline="middle"
                    className="fill-foreground"
                    fontSize="14"
                  >
                    <title>
                      {item.name}:{" "}
                      {item.score.value === null
                        ? "skor belum tersedia"
                        : `${format(item.score.value)} dari 100`}
                      ; {item.score.count} penilaian
                    </title>
                    {shortNames[item.id] ?? item.name}
                  </text>
                  {item.score.value === null && (
                    <circle
                      cx={edge.x}
                      cy={edge.y}
                      r="3.5"
                      fill="var(--muted-foreground)"
                      opacity="0.65"
                    >
                      <title>{item.name}: skor belum tersedia</title>
                    </circle>
                  )}
                </g>
              );
            })}
            {allAvailable && (
              <polygon
                points={criteria
                  .map((item, index) => {
                    const coordinate = point(index, item.score.value!);
                    return `${coordinate.x},${coordinate.y}`;
                  })
                  .join(" ")}
                fill="var(--chart-2)"
                fillOpacity="0.18"
                stroke="var(--chart-2)"
                strokeWidth="2.5"
              />
            )}
            {!allAvailable &&
              criteria.map((item, index) => {
                const next = criteria[(index + 1) % criteria.length];
                if (!next || item.score.value === null || next.score.value === null) return null;
                const start = point(index, item.score.value);
                const end = point((index + 1) % criteria.length, next.score.value);
                return (
                  <line
                    key={`${item.id}-${next.id}`}
                    x1={start.x}
                    y1={start.y}
                    x2={end.x}
                    y2={end.y}
                    stroke="var(--chart-2)"
                    strokeWidth="2.5"
                  />
                );
              })}
            {criteria.map((item, index) => {
              if (item.score.value === null) return null;
              const coordinate = point(index, item.score.value);
              return (
                <circle
                  key={item.id}
                  cx={coordinate.x}
                  cy={coordinate.y}
                  r="5"
                  fill="var(--chart-2)"
                  stroke="var(--background)"
                  strokeWidth="2"
                >
                  <title>
                    {item.name}: {format(item.score.value)} dari 100;{" "}
                    {item.score.status === "provisional" ? "skor berbasis bukti" : "skor final"};{" "}
                    {item.score.count} penilaian
                  </title>
                </circle>
              );
            })}
          </svg>
          {availableCount === 0 && (
            <p className="absolute inset-x-12 top-[45%] rounded-md border bg-card/95 p-2 text-center text-xs text-muted-foreground shadow-sm">
              Skor per nilai belum tersedia dari hasil yang dipilih.
            </p>
          )}
        </div>
        {availableCount < 9 && (
          <p className="text-xs text-muted-foreground">
            {availableCount < 3
              ? "Profil numerik belum dapat dibentuk; nilai yang tersedia ditampilkan sebagai titik."
              : "Garis hanya menghubungkan nilai bersebelahan yang memiliki skor."}
          </p>
        )}
        <ul className="mt-3 grid gap-x-4 gap-y-1 border-t pt-3 text-xs sm:grid-cols-2">
          {criteria.map((item) => (
            <li key={item.id} className="flex min-w-0 justify-between gap-2">
              <span className="truncate" title={item.name}>
                {item.name}
              </span>
              <span className="shrink-0 tabular-nums text-muted-foreground">
                {item.score.value === null
                  ? "Belum tersedia"
                  : `${format(item.score.value)}/100${item.score.status === "provisional" ? " · Berbasis bukti" : ""} · ${item.score.count} penilaian`}
              </span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
