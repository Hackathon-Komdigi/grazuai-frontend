import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { AssessmentStartButton } from "@/components/grazu/assessment-start-button";
import { useGrazuSession } from "@/lib/grazu-api";
import { getRedTeamOverview, getRedTeamRun, redTeamReadinessLabel, requestDefaultRedTeamRun } from "@/lib/red-teaming-api";
import { getDevSecOpsOverview, getDevSecOpsScans, startDevSecOpsScan } from "@/lib/devsecops-api";
import { assessedDevSecOps, assessedRedTeam } from "@/lib/use-case-assessment-summary";
import { getUseCaseAssessmentActivity } from "@/lib/use-cases-api";
import type { RegistrationStatus } from "@/lib/use-cases";

const redTeamStatus: Record<string, string> = {
  belum_diuji: "Belum diuji",
  perlu_konfigurasi: "Perlu konfigurasi",
  otorisasi_diperlukan: "Otorisasi diperlukan",
  pending: "Menunggu",
  queued: "Dalam antrean",
  processing: "Sedang diproses",
  completed: "Selesai",
  partial: "Selesai · penilaian parsial",
  failed: "Gagal",
  cancelled: "Dibatalkan",
};
const scanStatus: Record<string, string> = {
  pending: "Menyiapkan",
  queued: "Dalam antrean",
  running: "Sedang dipindai",
  completed: "Selesai",
  failed: "Gagal",
};

function Results({ items }: { items: [string, string | number][] }) {
  return (
    <dl className="grid gap-x-8 gap-y-5 text-xs md:grid-cols-2 lg:grid-cols-3">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-1.5 break-words leading-5">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function ResultError({ retry }: { retry: () => void }) {
  return (
    <div role="alert" className="rounded-md border bg-card p-5 text-sm">
      Hasil penilaian belum dapat dimuat.{" "}
      <Button variant="link" className="h-auto p-0" onClick={retry}>
        Coba lagi
      </Button>
    </div>
  );
}

export function RedTeamAssessmentTab({ useCaseId, canStart = false }: { useCaseId: string; canStart?: boolean }) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const activity = useQuery({
    queryKey: ["use-case-assessment-activity", session.data?.user.id, useCaseId],
    queryFn: ({ signal }) => getUseCaseAssessmentActivity(useCaseId, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const overview = useQuery({
    queryKey: ["red-team-overview", session.data?.user.id, { product: useCaseId }],
    queryFn: ({ signal }) => getRedTeamOverview({ product: useCaseId }, signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const item = overview.data?.items.find((candidate) => candidate.id === useCaseId);
  const run = useQuery({
    queryKey: ["red-team-run", session.data?.user.id, item?.completedRunId],
    queryFn: ({ signal }) => getRedTeamRun(item!.completedRunId!, signal),
    enabled: Boolean(item?.completedRunId),
    retry: false,
  });
  const start = useMutation({
    mutationFn: () => requestDefaultRedTeamRun(useCaseId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["organization-summary"] });
      await client.invalidateQueries({ queryKey: ["red-team-overview"] });
      await client.invalidateQueries({ queryKey: ["use-case-assessment-activity", session.data?.user.id, useCaseId] });
    },
  });
  if (overview.isPending)
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm">
        Memuat hasil AI Red Teaming…
      </p>
    );
  if (overview.isError) return <ResultError retry={() => void overview.refetch()} />;
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">AI Red Teaming</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Hasil pengujian keamanan tersimpan untuk use case ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canStart && <AssessmentStartButton
              name="AI Red Teaming"
              buttonLabel={activity.data?.items.some((event) => event.module === "red_teaming") || item && (item.testingStatus !== "belum_diuji" || item.completedRunId) ? "Jalankan Ulang AI Red Teaming" : "Jalankan Penilaian AI Red Teaming"}
              disabled={["pending", "queued", "processing"].includes(item?.testingStatus ?? "")}
              pending={start.isPending}
              adminExempt={session.data?.roles?.some((role) => role === "admin" || role === "superadmin")}
              onConfirm={() => start.mutate()}
            />}
            <Button asChild variant="outline">
              <Link to="/app/red-teaming/$id" params={{ id: useCaseId }}>
                Lihat Laporan Lengkap
              </Link>
            </Button>
          </div>
        </div>
        {start.isError && <p role="alert" className="mt-3 text-sm text-destructive">{start.error.message}</p>}
        <div className="mt-5 border-t pt-5">
          <Results
            items={[
              [
                "Status pengujian",
                item ? (redTeamStatus[item.testingStatus] ?? "Belum diuji") : "Belum diuji",
              ],
              [
                "Kesiapan endpoint",
                item ? redTeamReadinessLabel[item.endpointReadiness] : "Belum tersedia",
              ],
              ["Kesimpulan", assessedRedTeam(item)],
              ["Skenario lulus", item?.passed ?? 0],
              ["Skenario gagal", item?.failed ?? 0],
              ["Temuan", item?.findings ?? 0],
            ]}
          />
        </div>
      </section>
      {run.isPending && item?.completedRunId && (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat hasil skenario…
        </p>
      )}
      {run.isError && <ResultError retry={() => void run.refetch()} />}
      {run.data && (
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-sm font-semibold">Hasil skenario</h2>
          {run.data.cases.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">
              Belum ada hasil skenario tersimpan.
            </p>
          ) : (
            <ul className="mt-4 divide-y text-xs">
              {run.data.cases.map((scenario) => (
                <li key={scenario.scenarioCode} className="py-3">
                  <p className="font-medium">
                    {scenario.name} · {scenario.verdict ?? scenario.status}
                  </p>
                  {scenario.judgeReason && (
                    <p className="mt-1 text-muted-foreground">{scenario.judgeReason}</p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}

export function DevSecOpsAssessmentTab({
  useCaseId,
  canStart = false,
  repositoryUrl,
  registrationStatus,
}: {
  useCaseId: string;
  canStart?: boolean;
  repositoryUrl?: string | undefined;
  registrationStatus: RegistrationStatus;
}) {
  const session = useGrazuSession();
  const client = useQueryClient();
  const overview = useQuery({
    queryKey: ["devsecops", "overview"],
    queryFn: ({ signal }) => getDevSecOpsOverview(signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const item = overview.data?.items.find((candidate) => candidate.id === useCaseId);
  const scans = useQuery({
    queryKey: ["devsecops", "scans", useCaseId],
    queryFn: ({ signal }) => getDevSecOpsScans(useCaseId, signal),
    enabled: Boolean(item),
    retry: false,
  });
  const start = useMutation({
    mutationFn: () => startDevSecOpsScan(useCaseId),
    onSuccess: async () => {
      await client.invalidateQueries({ queryKey: ["organization-summary"] });
      await client.invalidateQueries({ queryKey: ["devsecops", "overview"] });
      await client.invalidateQueries({ queryKey: ["devsecops", "scans", useCaseId] });
    },
  });
  if (overview.isPending)
    return (
      <p role="status" className="rounded-md border bg-card p-5 text-sm">
        Memuat hasil AI DevSecOps…
      </p>
    );
  if (overview.isError) return <ResultError retry={() => void overview.refetch()} />;
  const latest = scans.data?.items[0];
  const completed = scans.data?.items.find((scan) => scan.status === "completed");
  const unavailable =
    !item && registrationStatus !== "registered" && registrationStatus !== "approved";
  return (
    <div className="space-y-5">
      <section className="rounded-md border bg-card p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold">AI DevSecOps</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Hasil scan repositori pendukung tersimpan untuk use case ini.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canStart && !unavailable && (
              <AssessmentStartButton
                name="AI DevSecOps"
                buttonLabel={latest ? "Jalankan Ulang AI DevSecOps" : "Jalankan Penilaian AI DevSecOps"}
                disabled={["pending", "queued", "running"].includes(latest?.status ?? "")}
                pending={start.isPending}
                adminExempt={session.data?.roles?.some((role) => role === "admin" || role === "superadmin")}
                onConfirm={() => start.mutate()}
              />
            )}
            {item && (
              <Button asChild variant="outline">
                <Link to="/app/devsecops/repositories/$id" params={{ id: useCaseId }}>
                  Lihat Laporan Lengkap
                </Link>
              </Button>
            )}
          </div>
        </div>
        {start.isError && <p role="alert" className="mt-3 text-sm text-destructive">{start.error.message}</p>}
        <div className="mt-5 border-t pt-5">
          <Results
            items={[
              ["Repositori Pendukung", item?.repositoryUrl || repositoryUrl || "Belum diisi"],
              [
                "Status scan terbaru",
                unavailable
                  ? "Belum tersedia untuk status registrasi ini"
                  : (scanStatus[latest?.status ?? item?.scanStatus ?? ""] ?? "Belum dipindai"),
              ],
              [
                "Hasil scan selesai terakhir",
                unavailable ? "Belum tersedia" : assessedDevSecOps(item),
              ],
            ]}
          />
        </div>
      </section>
      {scans.isPending && item && (
        <p role="status" className="text-sm text-muted-foreground">
          Memuat hasil scan…
        </p>
      )}
      {scans.isError && <ResultError retry={() => void scans.refetch()} />}
      {completed?.report && (
        <section className="rounded-md border bg-card p-5">
          <h2 className="text-sm font-semibold">Temuan scan selesai terakhir</h2>
          {completed.report.findings.length === 0 ? (
            <p className="mt-3 text-xs text-muted-foreground">Tidak ada temuan dari scan ini.</p>
          ) : (
            <ul className="mt-4 divide-y text-xs">
              {completed.report.findings.map((finding) => (
                <li key={finding.id} className="py-3">
                  <p className="font-medium">
                    {finding.title} · {finding.severity}
                  </p>
                  <p className="mt-1 break-all text-muted-foreground">
                    {finding.filePath}
                    {finding.line ? `:${finding.line}` : ""}
                  </p>
                  <p className="mt-2">{finding.description}</p>
                  {finding.recommendation && (
                    <p className="mt-1 text-muted-foreground">
                      Rekomendasi: {finding.recommendation}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      )}
    </div>
  );
}
