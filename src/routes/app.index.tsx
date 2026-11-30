import { useMemo, useState } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  Building2,
  ClipboardCheck,
  FileCheck2,
  GitBranch,
  HeartHandshake,
  Radar,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { OrganizationStatusSection } from "@/components/grazu/organization-status-section";
import {
  illustrative,
  fromApi,
  lifecycle,
  monthlyRegistrations,
  nationalIllustration,
  recentMonths,
  type DashboardMetric,
} from "@/components/grazu/dashboard-data";
import { pageHead } from "@/lib/grazu-navigation";
import { useGrazuSession } from "@/lib/grazu-api";
import { useOrganizationSummary } from "@/lib/organization-api";
import { useUseCases, riskClass, statusClass, formatRegistrationDate } from "@/lib/use-cases";
import { useCompliance, assessmentStatus } from "@/lib/compliance";
import { findings, useRepos } from "@/lib/devsecops";
import { useRedTeam, counts } from "@/lib/red-teaming";
import { ethicsPrinciples } from "@/lib/assessments";
import { organizationDisplayName } from "@/lib/admin-orgs";
import welcomeBackground from "@/assets/dashboard-welcome-ai-network.png";
import welcomeChip from "@/assets/dashboard-welcome-chip.png";

export const Route = createFileRoute("/app/")({
  head: () => pageHead("Dasbor", "Ringkasan tata kelola AI dan aktivitas organisasi."),
  component: Dashboard,
});

const panel = "rounded-2xl border border-border bg-card shadow-sm";
const organizationFallback = {
  useCases: 12,
  statuses: [3, 2, 1, 5, 1],
  risk: [6, 4, 2],
  riskAssessments: 9,
  ethicsAssessments: 7,
  ethicsCompleted: 5,
  redTeamRuns: 4,
  passed: 18,
  failed: 3,
  skipped: 2,
  securityFindings: 3,
  repositories: 2,
  completedScans: 5,
  highFindings: 1,
  secretFindings: 1,
  complianceEvaluations: 6,
  complianceFollowup: 2,
  complianceFulfilled: 4,
  registrationTrend: [1, 2, 1, 3, 2, 3],
  organizationTrend: [0, 0, 0, 0, 0, 1],
} as const;
const statusColors = ["bg-teal-600", "bg-sky-600", "bg-amber-500", "bg-emerald-600", "bg-rose-500"];
const membershipLabels: Record<string, string> = {
  organization_admin: "Admin Organisasi",
  owner: "Pemilik Organisasi",
  admin: "Admin Organisasi",
  organization_member: "Anggota Organisasi",
  member: "Anggota Organisasi",
};
const verificationLabels: Record<string, string> = {
  verified: "Terverifikasi",
  pending: "Menunggu verifikasi",
  rejected: "Verifikasi ditolak",
};

type MetricCard = {
  title: string;
  metric: DashboardMetric<number>;
  caption: string;
  icon: typeof Activity;
};
function Metric({ title, metric, caption, icon: Icon }: MetricCard) {
  return (
    <article className={`${panel} min-w-0 p-4 sm:p-5`}>
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm font-medium text-muted-foreground">{title}</p>
        <Icon aria-hidden="true" className="size-5 shrink-0 text-teal-700 dark:text-teal-300" />
      </div>
      <p className="mt-3 text-3xl font-semibold tabular-nums">{metric.value ?? "—"}</p>
      <p className="mt-2 text-xs leading-5 text-muted-foreground">
        {metric.value == null ? "Data belum tersedia" : caption}
      </p>
    </article>
  );
}
function SectionHeading({ title, caption }: { title: string; caption?: string }) {
  return (
    <div className="mb-5">
      <h2 className="text-lg font-semibold">{title}</h2>
      {caption && <p className="mt-1 text-sm text-muted-foreground">{caption}</p>}
    </div>
  );
}
function SummaryStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-xl bg-muted/60 p-3">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums">{value}</p>
    </div>
  );
}
function Dashboard() {
  const session = useGrazuSession();
  const organizationSummary = useOrganizationSummary();
  const allProducts = useUseCases();
  const compliance = useCompliance();
  const repos = useRepos();
  const redTeam = useRedTeam();
  const [selectedOrganizationId, setSelectedOrganizationId] = useState<string | null>(null);
  const [requestedScope, setRequestedScope] = useState<"organization" | "national" | null>(null);
  const memberships =
    organizationSummary.data?.memberships.filter((item) => item.status === "active") ?? [];
  const selected =
    memberships.find((item) => item.organizationId === selectedOrganizationId) ?? memberships[0];
  const scope =
    requestedScope === "organization" && !selected
      ? "national"
      : (requestedScope ?? (selected ? "organization" : "national"));
  const organizationRows = useMemo(
    () =>
      selected ? allProducts.filter((item) => item.organizationId === selected.organizationId) : [],
    [allProducts, selected],
  );
  const rows = scope === "organization" ? organizationRows : [];
  const rowIds = new Set(rows.map((item) => item.id));
  const scopedAssessments = compliance.assessments.filter((item) => rowIds.has(item.productId));
  const scopedRepos = repos.filter((item) => rowIds.has(item.productId));
  const repoIds = new Set(scopedRepos.map((item) => item.id));
  const scopedFindings = findings.filter((item) => repoIds.has(item.repoId));
  const endpointIds = new Set(
    redTeam.endpoints.filter((item) => rowIds.has(item.productId)).map((item) => item.id),
  );
  const scopedRuns = redTeam.runs.filter((item) => endpointIds.has(item.endpointId));
  const results = scopedRuns.flatMap((item) => item.results);
  const redCounts = counts(results);
  const demo = scope === "organization";
  const hasOrganizationRecords = rows.length > 0;
  const kpis: MetricCard[] = [
    {
      title: "Total Use Case AI",
      metric: illustrative(
        demo
          ? hasOrganizationRecords
            ? rows.length
            : organizationFallback.useCases
          : nationalIllustration.useCases,
      ),
      caption: "Use case terdaftar",
      icon: Sparkles,
    },
    {
      title: "Organisasi Terdaftar",
      metric: demo ? fromApi(1) : illustrative(nationalIllustration.organizations),
      caption: demo ? "Organisasi yang dipilih" : "Agregat nasional",
      icon: Building2,
    },
    {
      title: "Use Case Dalam Peninjauan",
      metric: illustrative(
        demo
          ? hasOrganizationRecords
            ? rows.filter((item) => item.registrationStatus === "under_review").length
            : organizationFallback.statuses[1]
          : nationalIllustration.statuses[1],
      ),
      caption: "Menunggu hasil peninjauan",
      icon: ClipboardCheck,
    },
    {
      title: "Asesmen Risiko",
      metric: illustrative(
        demo ? organizationFallback.riskAssessments : nationalIllustration.riskAssessments,
      ),
      caption: "Asesmen yang tersedia",
      icon: ShieldAlert,
    },
    {
      title: "Asesmen Etika AI",
      metric: illustrative(
        demo ? organizationFallback.ethicsAssessments : nationalIllustration.ethicsAssessments,
      ),
      caption: "Asesmen yang tersedia",
      icon: HeartHandshake,
    },
    {
      title: "Pengujian Red Teaming",
      metric: illustrative(
        demo
          ? hasOrganizationRecords
            ? scopedRuns.length
            : organizationFallback.redTeamRuns
          : nationalIllustration.redTeamRuns,
      ),
      caption: "Pelaksanaan pengujian",
      icon: Radar,
    },
    {
      title: "Temuan Keamanan",
      metric: illustrative(
        demo
          ? hasOrganizationRecords
            ? scopedFindings.filter((item) => item.status === "Terbuka").length
            : organizationFallback.securityFindings
          : nationalIllustration.securityFindings,
      ),
      caption: "Temuan terbuka",
      icon: GitBranch,
    },
    {
      title: "Evaluasi Kepatuhan",
      metric: illustrative(
        demo
          ? hasOrganizationRecords
            ? scopedAssessments.length
            : organizationFallback.complianceEvaluations
          : nationalIllustration.complianceEvaluations,
      ),
      caption: "Evaluasi tata kelola",
      icon: FileCheck2,
    },
  ];
  const progress = demo
    ? hasOrganizationRecords
      ? lifecycle.map(({ code }) => rows.filter((item) => item.registrationStatus === code).length)
      : [...organizationFallback.statuses]
    : [...nationalIllustration.statuses];
  const progressTotal = progress.reduce((sum, value) => sum + value, 0);
  const riskCounts = demo
    ? hasOrganizationRecords
      ? ["Rendah", "Sedang", "Tinggi"].map(
          (level) => rows.filter((item) => item.risk === level).length,
        )
      : [...organizationFallback.risk]
    : [...nationalIllustration.risk];
  const months = recentMonths();
  const registrations = demo
    ? hasOrganizationRecords
      ? monthlyRegistrations(rows)
      : organizationFallback.registrationTrend
    : nationalIllustration.registrationTrend;
  const trendRows = months.map((month, index) => ({
    bulan: month.label,
    jumlah: registrations[index] ?? 0,
  }));
  const organizationTrendRows = months.map((month, index) => ({
    bulan: month.label,
    jumlah:
      (demo ? organizationFallback.organizationTrend : nationalIllustration.organizationTrend)[
        index
      ] ?? 0,
  }));
  const activities = [
    ...rows.map((item) => ({
      id: item.id,
      title: "Use case didaftarkan",
      text: item.name,
      date: item.updatedAt || item.date,
      module: "Registrasi Use Case",
    })),
    ...scopedAssessments.map((item) => ({
      id: item.id,
      title: "Evaluasi kepatuhan diperbarui",
      text: `Evaluasi ${item.id}`,
      date: item.updated,
      module: "Kepatuhan",
    })),
    ...scopedRuns.map((item) => ({
      id: item.id,
      title: "Pengujian red teaming selesai",
      text: `Pengujian ${item.id}`,
      date: item.date,
      module: "AI Red Teaming",
    })),
    ...scopedRepos
      .filter((item) => item.scanStatus !== "Belum dipindai")
      .map((item) => ({
        id: item.id,
        title: "Pemindaian keamanan diperbarui",
        text: item.name,
        date: item.lastScan,
        module: "AI DevSecOps",
      })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);
  const name =
    session.data?.user.displayName?.trim() || session.data?.user.email?.split("@")[0] || "Pengguna";
  return (
    <div className="space-y-7 pb-8">
      <section
        data-tour="dashboard-welcome"
        className="relative flex min-h-[200px] items-center overflow-hidden rounded-3xl border border-teal-200 bg-[#effbf7] px-5 py-7 text-slate-900 shadow-sm dark:border-teal-900 dark:bg-slate-950 dark:text-slate-50 sm:px-8 sm:py-9"
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-cover opacity-100 dark:opacity-25"
          style={{
            backgroundImage: `url(${welcomeBackground})`,
            backgroundPosition: "center center",
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-full bg-gradient-to-r from-white/70 via-white/55 to-transparent dark:hidden sm:w-[58%]"
        />
        <img
          src={welcomeChip}
          alt=""
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-3 -left-3 w-28 opacity-40 dark:opacity-20 sm:w-32"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 hidden dark:block dark:bg-gradient-to-r dark:from-slate-950 dark:via-slate-950/85 dark:to-transparent"
        />
        <div className="relative z-10 w-full max-w-3xl">
          <p className="mb-3 text-xs font-semibold uppercase tracking-[0.18em] text-teal-800 dark:text-teal-200">
            Adposi AI yang Aman, Etis, dan Bertanggung Jawab
          </p>
          <h1 className="text-2xl font-semibold leading-tight sm:text-3xl">
            Selamat datang, {name}
          </h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-700 dark:text-slate-200">
            Pantau perkembangan adopsi, risiko, keamanan, etika, dan kepatuhan AI melalui satu
            platform tata kelola yang terintegrasi.
          </p>
          {selected && (
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs">
              <span className="rounded-full border border-teal-300 bg-white/80 px-3 py-1.5 dark:border-teal-700 dark:bg-slate-900">
                Organisasi: {selected.name}
              </span>
              <span className="rounded-full border border-teal-300 bg-white/80 px-3 py-1.5 dark:border-teal-700 dark:bg-slate-900">
                Peran: {membershipLabels[selected.membershipRole] ?? selected.membershipRole}
              </span>
              <span className="rounded-full border border-teal-300 bg-white/80 px-3 py-1.5 dark:border-teal-700 dark:bg-slate-900">
                {verificationLabels[selected.verificationStatus ?? ""] ??
                  "Status verifikasi belum tersedia"}
              </span>
            </div>
          )}
          {selected && (
            <div className="mt-5 flex flex-wrap gap-2">
              <Button asChild variant="outline">
                <Link to="/app/organization">Lihat Organisasi</Link>
              </Button>
              {session.data?.permissions.includes("usecases.create") && (
                <Button asChild>
                  <Link to="/app/use-cases/new">Daftarkan Use Case AI</Link>
                </Button>
              )}
            </div>
          )}
        </div>
      </section>
      {organizationSummary.authState === "authenticated" &&
        (organizationSummary.isPending || organizationSummary.isError || !selected) && (
          <OrganizationStatusSection />
        )}
      {memberships.length > 1 && (
        <div className={`${panel} flex flex-wrap items-center gap-3 p-4`}>
          <label htmlFor="dashboard-organization" className="text-sm font-medium">
            Organisasi dasbor
          </label>
          <select
            id="dashboard-organization"
            value={selected?.organizationId ?? ""}
            onChange={(event) => setSelectedOrganizationId(event.target.value)}
            className="min-h-11 min-w-0 flex-1 rounded-lg border bg-background px-3 text-sm sm:max-w-sm"
          >
            {memberships.map((item) => (
              <option key={item.organizationId} value={item.organizationId}>
                {item.name}
              </option>
            ))}
          </select>
          <p className="text-xs text-muted-foreground">Pilihan ini hanya berlaku di dasbor.</p>
        </div>
      )}
      <section aria-label="Statistik utama" className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map((item) => (
          <Metric key={item.title} {...item} />
        ))}
      </section>
      <section
        className={`${panel} flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between`}
      >
        <div>
          <h2 className="font-semibold">Cakupan analitik</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Pilih cakupan untuk melihat ringkasan tata kelola AI.
          </p>
        </div>
        <div role="group" aria-label="Cakupan analitik" className="flex flex-wrap gap-2">
          <Button
            size="sm"
            variant={scope === "organization" ? "default" : "outline"}
            disabled={!selected}
            aria-pressed={scope === "organization"}
            onClick={() => setRequestedScope("organization")}
          >
            Organisasi Saya
          </Button>
          <Button
            size="sm"
            variant={scope === "national" ? "default" : "outline"}
            aria-pressed={scope === "national"}
            onClick={() => setRequestedScope("national")}
          >
            Nasional
          </Button>
        </div>
      </section>
      <section className={`${panel} p-5 sm:p-6`}>
        <SectionHeading
          title="Progres Registrasi Use Case AI"
          caption="Distribusi status sesuai alur registrasi yang tersedia."
        />
        <div
          className="flex h-4 overflow-hidden rounded-full bg-muted"
          role="img"
          aria-label={lifecycle.map((item, i) => `${item.label}: ${progress[i]}`).join(", ")}
        >
          {progress.map((value, index) => (
            <div
              key={lifecycle[index]?.code ?? index}
              className={statusColors[index]}
              style={{ width: `${progressTotal ? (value / progressTotal) * 100 : 0}%` }}
            />
          ))}
        </div>
        <div className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {lifecycle.map((item, index) => (
            <div key={item.code} className="flex items-center gap-2 rounded-lg bg-muted/40 p-3">
              <span className={`size-2.5 shrink-0 rounded-full ${statusColors[index]}`} />
              <div>
                <p className="text-xs text-muted-foreground">{item.label}</p>
                <p className="font-semibold tabular-nums">
                  {progress[index]}{" "}
                  <span className="text-xs font-normal text-muted-foreground">
                    (
                    {progressTotal ? Math.round(((progress[index] ?? 0) / progressTotal) * 100) : 0}
                    %)
                  </span>
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <section className={`${panel} p-5 sm:p-6`}>
          <SectionHeading
            title="Ringkasan Penilaian Risiko AI"
            caption="Distribusi klasifikasi risiko use case AI."
          />
          <div className="mb-3 grid grid-cols-2 gap-2">
            <SummaryStat
              label="Total asesmen risiko"
              value={
                demo ? organizationFallback.riskAssessments : nationalIllustration.riskAssessments
              }
            />
            <SummaryStat label="Perlu tindak lanjut" value={demo ? 2 : 17} />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {["Rendah", "Sedang", "Tinggi"].map((label, index) => (
              <SummaryStat key={label} label={label} value={riskCounts[index] ?? 0} />
            ))}
          </div>
        </section>
        <section className={`${panel} p-5 sm:p-6`}>
          <SectionHeading
            title="Ringkasan Etika AI"
            caption="Sembilan nilai etika yang digunakan oleh modul asesmen."
          />
          <div className="grid grid-cols-3 gap-2">
            <SummaryStat
              label="Total asesmen"
              value={
                demo
                  ? organizationFallback.ethicsAssessments
                  : nationalIllustration.ethicsAssessments
              }
            />
            <SummaryStat label="Selesai" value={demo ? organizationFallback.ethicsCompleted : 52} />
            <SummaryStat
              label="Berjalan"
              value={
                demo
                  ? organizationFallback.ethicsAssessments - organizationFallback.ethicsCompleted
                  : 12
              }
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {ethicsPrinciples.map((item) => (
              <span key={item.id} className="rounded-lg border bg-muted/40 px-2.5 py-1.5 text-xs">
                {item.name}
              </span>
            ))}
          </div>
        </section>
        <section className={`${panel} p-5 sm:p-6`}>
          <SectionHeading
            title="Hasil Pengujian AI Red Teaming"
            caption="Pelaksanaan pengujian dan hasil skenario."
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <SummaryStat
              label="Pengujian selesai"
              value={
                demo
                  ? hasOrganizationRecords
                    ? scopedRuns.length
                    : organizationFallback.redTeamRuns
                  : nationalIllustration.redTeamRuns
              }
            />
            <SummaryStat
              label="Skenario berhasil"
              value={
                demo
                  ? hasOrganizationRecords
                    ? redCounts.passed
                    : organizationFallback.passed
                  : 112
              }
            />
            <SummaryStat
              label="Skenario gagal"
              value={
                demo
                  ? hasOrganizationRecords
                    ? redCounts.failed
                    : organizationFallback.failed
                  : 18
              }
            />
            <SummaryStat
              label="Belum diuji"
              value={
                demo
                  ? hasOrganizationRecords
                    ? redCounts.skipped
                    : organizationFallback.skipped
                  : 8
              }
            />
          </div>
        </section>
        <section className={`${panel} p-5 sm:p-6`}>
          <SectionHeading
            title="Ringkasan AI DevSecOps"
            caption="Pemantauan repositori dan temuan keamanan."
          />
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <SummaryStat
              label="Repositori"
              value={
                demo
                  ? hasOrganizationRecords
                    ? scopedRepos.length
                    : organizationFallback.repositories
                  : 24
              }
            />
            <SummaryStat
              label="Pemindaian berhasil"
              value={
                demo
                  ? hasOrganizationRecords
                    ? scopedRepos.filter((item) => item.scanStatus === "Berhasil").length
                    : organizationFallback.completedScans
                  : 41
              }
            />
            <SummaryStat
              label="Temuan terbuka"
              value={
                demo
                  ? hasOrganizationRecords
                    ? scopedFindings.filter((item) => item.status === "Terbuka").length
                    : organizationFallback.securityFindings
                  : nationalIllustration.securityFindings
              }
            />
            <SummaryStat
              label="Prioritas tinggi"
              value={
                demo
                  ? hasOrganizationRecords
                    ? scopedFindings.filter(
                        (item) =>
                          item.status === "Terbuka" && ["Critical", "High"].includes(item.severity),
                      ).length
                    : organizationFallback.highFindings
                  : 5
              }
            />
          </div>
          {demo && (
            <p className="mt-3 text-xs text-muted-foreground">
              Temuan paparan rahasia:{" "}
              {hasOrganizationRecords
                ? scopedFindings.filter(
                    (item) => item.category === "Secret Scanning" && item.status === "Terbuka",
                  ).length
                : organizationFallback.secretFindings}{" "}
              · Status pemindaian terakhir: {scopedRepos[0]?.scanStatus ?? "Berhasil"}
            </p>
          )}
        </section>
      </div>
      <section className={`${panel} p-5 sm:p-6`}>
        <SectionHeading
          title="Ringkasan Kepatuhan Regulasi"
          caption="Ringkasan evaluasi dan tindak lanjut regulasi."
        />
        <div className="grid gap-2 sm:grid-cols-3">
          <SummaryStat
            label="Total evaluasi"
            value={
              demo
                ? hasOrganizationRecords
                  ? scopedAssessments.length
                  : organizationFallback.complianceEvaluations
                : nationalIllustration.complianceEvaluations
            }
          />
          <SummaryStat
            label="Perlu tindak lanjut"
            value={
              demo
                ? hasOrganizationRecords
                  ? scopedAssessments.filter(
                      (item) => assessmentStatus(item) !== "Kontrol Terpenuhi (Simulasi)",
                    ).length
                  : organizationFallback.complianceFollowup
                : 14
            }
          />
          <SummaryStat
            label="Kontrol terpenuhi"
            value={
              demo
                ? hasOrganizationRecords
                  ? scopedAssessments.filter(
                      (item) => assessmentStatus(item) === "Kontrol Terpenuhi (Simulasi)",
                    ).length
                  : organizationFallback.complianceFulfilled
                : 39
            }
          />
        </div>
      </section>
      <section className={`${panel} p-5 sm:p-6`}>
        <SectionHeading
          title="Tren Adopsi AI dan Organisasi"
          caption="Perkembangan dalam enam bulan terakhir."
        />
        <div className="grid gap-7 lg:grid-cols-2">
          <div>
            <h3 className="mb-3 text-sm font-semibold">Tren Registrasi Use Case AI</h3>
            <div
              className="h-44 w-full"
              role="img"
              aria-label={trendRows
                .map((item) => `${item.bulan}: ${item.jumlah} use case`)
                .join(", ")}
            >
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendRows} margin={{ top: 8, right: 8, left: -25, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bulan" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
                  <Tooltip formatter={(value) => [value, "Use case"]} />
                  <Area
                    type="monotone"
                    dataKey="jumlah"
                    stroke="#0d9488"
                    fill="#ccfbf1"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div>
            <h3 className="mb-3 text-sm font-semibold">Pertumbuhan Organisasi</h3>
            <div
              className="h-44 w-full"
              role="img"
              aria-label={organizationTrendRows
                .map((item) => `${item.bulan}: ${item.jumlah} organisasi`)
                .join(", ")}
            >
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={organizationTrendRows}
                  margin={{ top: 8, right: 8, left: -25, bottom: 0 }}
                >
                  <CartesianGrid strokeDasharray="3 3" vertical={false} />
                  <XAxis dataKey="bulan" tickLine={false} axisLine={false} fontSize={11} />
                  <YAxis allowDecimals={false} tickLine={false} axisLine={false} fontSize={11} />
                  <Tooltip formatter={(value) => [value, "Organisasi"]} />
                  <Bar dataKey="jumlah" fill="#059669" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </section>
      {selected && (
        <section className={`${panel} p-5 sm:p-6`}>
          <SectionHeading
            title="Perbandingan Organisasi dan Nasional"
            caption="Perbandingan jumlah use case AI terdaftar pada cakupan yang dipilih."
          />
          <div className="grid grid-cols-2 gap-3">
            <SummaryStat
              label="Organisasi Saya"
              value={
                hasOrganizationRecords ? organizationRows.length : organizationFallback.useCases
              }
            />
            <SummaryStat label="Nasional" value={nationalIllustration.useCases} />
          </div>
        </section>
      )}
      <section className={`${panel} overflow-hidden`}>
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-5">
          <div>
            <h2 className="text-lg font-semibold">Use Case Terbaru</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {scope === "national"
                ? "Pendaftaran use case AI pada cakupan yang dipilih."
                : "Use case terbaru dari organisasi yang dipilih."}
            </p>
          </div>
          <Button asChild variant="ghost" size="sm">
            <Link to="/app/use-cases">
              Lihat semua <ArrowRight aria-hidden="true" className="ml-1 size-4" />
            </Link>
          </Button>
        </div>
        {scope === "national" ? (
          <p className="p-5 text-sm text-muted-foreground">
            Buka daftar use case untuk melihat rincian sesuai akses Anda.
          </p>
        ) : rows.length === 0 ? (
          <p className="p-5 text-sm text-muted-foreground">
            Belum ada rincian use case untuk ditampilkan.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-sm">
              <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
                <tr>
                  {["Use Case", "Organisasi", "Sektor", "Risiko", "Status", "Tanggal"].map(
                    (label) => (
                      <th key={label} className="px-5 py-3 font-medium">
                        {label}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {rows.slice(0, 5).map((item) => (
                  <tr key={item.id} className="border-b last:border-0">
                    <td className="px-5 py-3 font-medium">{item.name}</td>
                    <td className="px-5 py-3">{selected?.name || organizationDisplayName(item)}</td>
                    <td className="px-5 py-3">{item.sector}</td>
                    <td className="px-5 py-3">
                      <span className={`status ${riskClass(item.risk)}`}>{item.risk}</span>
                    </td>
                    <td className="px-5 py-3">
                      <span className={`status ${statusClass(item.status)}`}>{item.status}</span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-3">
                      {formatRegistrationDate(item.date)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <section className={`${panel} p-5 sm:p-6`}>
        <SectionHeading
          title="Aktivitas Terbaru"
          caption="Aktivitas terbaru dari modul tata kelola AI."
        />
        {activities.length ? (
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {activities.map((item) => (
              <li key={item.id} className="flex gap-3 rounded-xl bg-muted/40 p-4">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-100">
                  <Activity aria-hidden="true" className="size-4" />
                </span>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{item.title}</p>
                  <p className="mt-1 break-words text-xs text-muted-foreground">{item.text}</p>
                  <p className="mt-2 text-xs text-muted-foreground">
                    {item.module} · {formatRegistrationDate(item.date)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-muted-foreground">
            {scope === "national"
              ? "Aktivitas organisasi lain tidak ditampilkan dalam cakupan nasional."
              : "Belum ada aktivitas yang tersedia untuk organisasi ini."}
          </p>
        )}
      </section>
    </div>
  );
}
