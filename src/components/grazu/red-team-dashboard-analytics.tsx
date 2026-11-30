import { Link } from "@tanstack/react-router";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, XAxis, YAxis } from "recharts";
import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";
import type { RedTeamOverview } from "@/lib/red-teaming-api";

const severityName: Record<string, string> = {
  critical: "Kritis",
  high: "Tinggi",
  medium: "Sedang",
  low: "Rendah",
};
const statusName: Record<string, string> = {
  pending: "Menunggu",
  processing: "Berjalan",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};
const formatDate = (value: string) =>
  new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" }).format(
    new Date(value),
  );

function EmptyChart({ children }: { children: string }) {
  return (
    <p className="flex min-h-48 items-center justify-center text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export function RedTeamDashboardAnalytics({ data }: { data: RedTeamOverview }) {
  const scored = data.statistics.scoredUseCases > 0;
  const verdicts = data.scenarioDistribution.some(
    (item) => item.passed + item.failed + item.inconclusive > 0,
  );
  const hasDecisions = data.scenarioDistribution.length > 0;
  const scenarioData = data.scenarioDistribution.map((item) => ({
    ...item,
    label: item.code.replace(/^RT_/, ""),
  }));
  const severityData = data.severityDistribution.map((item) => ({
    ...item,
    label: severityName[item.severity] ?? item.severity,
  }));
  return (
    <div className="space-y-4">
      <div className="grid gap-4 xl:grid-cols-2">
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Distribusi skor ketahanan</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Skor dari pengujian selesai yang sudah dinilai. Cakupan parsial tetap ditandai pada
            hasil.
          </p>
          {!scored ? (
            <EmptyChart>Belum ada pengujian berskor untuk ditampilkan.</EmptyChart>
          ) : (
            <ChartContainer
              config={{ count: { label: "Use case", color: "#0d9488" } }}
              className="mt-4 h-52 w-full aspect-auto"
              role="img"
              aria-label="Distribusi skor ketahanan"
            >
              <BarChart
                accessibilityLayer
                data={data.scoreDistribution}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="count" radius={[3, 3, 0, 0]}>
                  {data.scoreDistribution.map((item, index) => (
                    <Cell
                      key={item.label}
                      fill={["#e11d48", "#ea580c", "#d97706", "#059669"][index] ?? "#64748b"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ChartContainer>
          )}
        </section>
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Distribusi kelulusan skenario</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Putusan pada pengujian selesai terbaru setiap use case.
          </p>
          {!verdicts ? (
            <EmptyChart>Belum ada putusan skenario yang dapat dibandingkan.</EmptyChart>
          ) : (
            <ChartContainer
              config={{
                passed: { label: "Lulus", color: "#059669" },
                failed: { label: "Gagal", color: "#e11d48" },
                inconclusive: { label: "Tidak dapat ditentukan", color: "#d97706" },
              }}
              className="mt-4 h-52 w-full aspect-auto"
              role="img"
              aria-label="Jumlah skenario lulus dan gagal"
            >
              <BarChart
                accessibilityLayer
                data={scenarioData}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="label" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Bar dataKey="passed" stackId="scenario" fill="#059669" />
                <Bar dataKey="inconclusive" stackId="scenario" fill="#d97706" />
                <Bar dataKey="failed" stackId="scenario" fill="#e11d48" radius={[3, 3, 0, 0]} />
              </BarChart>
            </ChartContainer>
          )}
        </section>
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Temuan menurut tingkat dampak</h2>
          {!hasDecisions ? (
            <EmptyChart>Belum ada temuan keamanan pada hasil yang dipilih.</EmptyChart>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                {data.statistics.findings} temuan dari putusan skenario yang telah dinilai.
              </p>
              <ChartContainer
                config={{ count: { label: "Temuan", color: "#e11d48" } }}
                className="mt-4 h-52 w-full aspect-auto"
                role="img"
                aria-label="Temuan menurut tingkat dampak"
              >
                <BarChart
                  accessibilityLayer
                  data={severityData}
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid vertical={false} strokeDasharray="3 3" />
                  <XAxis dataKey="label" tickLine={false} axisLine={false} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="#e11d48" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ChartContainer>
            </>
          )}
        </section>
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Temuan berdasarkan kategori</h2>
          {!hasDecisions ? (
            <EmptyChart>Belum ada kategori temuan yang dapat ditampilkan.</EmptyChart>
          ) : (
            <>
              <p className="mt-1 text-xs text-muted-foreground">
                Kategori yang diuji tetap terlihat saat jumlah temuan nol.
              </p>
              <ChartContainer
                config={{ count: { label: "Temuan", color: "#d97706" } }}
                className="mt-4 w-full aspect-auto"
                style={{ height: Math.max(208, data.categoryDistribution.length * 36) }}
                role="img"
                aria-label="Temuan menurut kategori skenario"
              >
                <BarChart
                  accessibilityLayer
                  data={data.categoryDistribution}
                  layout="vertical"
                  margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
                >
                  <CartesianGrid horizontal={false} strokeDasharray="3 3" />
                  <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} />
                  <YAxis
                    type="category"
                    dataKey="category"
                    width={132}
                    tickLine={false}
                    axisLine={false}
                  />
                  <ChartTooltip content={<ChartTooltipContent />} />
                  <Bar dataKey="count" fill="#d97706" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ChartContainer>
            </>
          )}
        </section>
      </div>
      <div className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Tren pengujian</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Penilaian sah terakhir per use case dalam 12 bulan terakhir.
          </p>
          {data.trend.length === 0 ? (
            <EmptyChart>Belum ada pengujian selesai dalam 12 bulan terakhir.</EmptyChart>
          ) : (
            <ChartContainer
              config={{ count: { label: "Pengujian selesai", color: "#0d9488" } }}
              className="mt-4 h-52 w-full aspect-auto"
              role="img"
              aria-label="Tren bulanan pengujian selesai"
            >
              <LineChart
                accessibilityLayer
                data={data.trend}
                margin={{ top: 8, right: 8, bottom: 0, left: 0 }}
              >
                <CartesianGrid vertical={false} strokeDasharray="3 3" />
                <XAxis dataKey="month" tickLine={false} axisLine={false} />
                <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={28} />
                <ChartTooltip content={<ChartTooltipContent />} />
                <Line
                  dataKey="count"
                  type="monotone"
                  stroke="#0d9488"
                  strokeWidth={2.5}
                  dot={{ r: 3 }}
                />
              </LineChart>
            </ChartContainer>
          )}
        </section>
        <section className="rounded-md border bg-card p-5">
          <h2 className="font-semibold">Aktivitas terbaru</h2>
          {data.activity.length === 0 ? (
            <EmptyChart>Belum ada aktivitas pengujian pada data yang dipilih.</EmptyChart>
          ) : (
            <ol className="mt-4 divide-y text-sm">
              {data.activity.map((item) => (
                <li
                  key={item.runId}
                  className="flex items-start justify-between gap-3 py-2 first:pt-0"
                >
                  <Link
                    className="min-w-0 truncate font-medium text-teal-700 underline-offset-2 hover:underline focus-visible:underline dark:text-teal-300"
                    to="/app/red-teaming/runs/$id"
                    params={{ id: item.runId }}
                  >
                    {item.name}
                  </Link>
                  <span className="shrink-0 text-xs text-muted-foreground">
                    {statusName[item.status] ?? "Pengujian"} ·{" "}
                    {formatDate(item.completedAt ?? item.createdAt)}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}
