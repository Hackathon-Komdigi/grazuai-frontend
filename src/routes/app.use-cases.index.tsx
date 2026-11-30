import { organizationDisplayName } from "@/lib/admin-orgs";
import { useQuery } from "@tanstack/react-query";
import { useGrazuSession } from "@/lib/grazu-api";
import { listRegisteredUseCases, toUseCase } from "@/lib/use-cases-api";
import { formatUseCaseRegion } from "@/lib/use-case-registry";
import {
  assessedRisk,
  assessedEthics,
  assessedRedTeam,
  assessedDevSecOps,
  useCaseAssessmentLists,
} from "@/lib/use-case-assessment-summary";
import { useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { pageHead } from "@/lib/grazu-navigation";
import {
  filterUseCases,
  riskClass,
  sectors,
  statusClass,
  registrationStatuses,
  registrationStatusLabels,
  formatRegistrationDate,
} from "@/lib/use-cases";

export const Route = createFileRoute("/app/use-cases/")({
  head: () =>
    pageHead(
      "Registrasi Use Case AI",
      "Kelola pendaftaran dan pemantauan implementasi kecerdasan artifisial.",
    ),
  component: Registry,
});

const selectCls = "h-9 rounded-md border bg-card px-3 text-xs text-foreground";

function Registry() {
  const session = useGrazuSession();
  const query = useQuery({
    queryKey: ["registered-use-cases", session.data?.user.id],
    queryFn: ({ signal }) => listRegisteredUseCases(signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const list = query.data?.items.map(toUseCase) ?? [];
  const riskResults = useQuery({
    queryKey: ["use-case-assessments", session.data?.user.id, "risk"],
    queryFn: ({ signal }) => useCaseAssessmentLists.risk(signal),
    enabled: session.isSuccess && query.isSuccess,
    retry: false,
  });
  const ethicsResults = useQuery({
    queryKey: ["use-case-assessments", session.data?.user.id, "ethics"],
    queryFn: ({ signal }) => useCaseAssessmentLists.ethics(signal),
    enabled: session.isSuccess && query.isSuccess,
    retry: false,
  });
  const redTeamResults = useQuery({
    queryKey: ["use-case-assessments", session.data?.user.id, "red-team"],
    queryFn: ({ signal }) => useCaseAssessmentLists.redTeam(signal),
    enabled: session.isSuccess && query.isSuccess,
    retry: false,
  });
  const devSecOpsResults = useQuery({
    queryKey: ["use-case-assessments", session.data?.user.id, "devsecops"],
    queryFn: ({ signal }) => useCaseAssessmentLists.devSecOps(signal),
    enabled: session.isSuccess && query.isSuccess,
    retry: false,
  });
  const riskById = new Map(riskResults.data?.map((item) => [item.id, item]));
  const ethicsById = new Map(ethicsResults.data?.map((item) => [item.id, item]));
  const redTeamById = new Map(redTeamResults.data?.map((item) => [item.id, item]));
  const devSecOpsById = new Map(devSecOpsResults.data?.map((item) => [item.id, item]));
  const isPlatform =
    session.data?.roles?.some((role) => role === "superadmin" || role === "admin") ?? false;
  const canCreate =
    session.data?.permissions.includes("usecases.create") &&
    (isPlatform || session.data.organizations?.some((org) => org.status === "active"));
  const navigate = useNavigate();
  const [q, setQ] = useState("");
  const [sector, setSector] = useState("");
  const [risk, setRisk] = useState("");
  const [status, setStatus] = useState("");
  const rows = filterUseCases(list, q, sector, "", status).filter(
    (row) => !risk || assessedRisk(riskById.get(row.id)) === risk,
  );
  return (
    <>
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold">Registrasi Use Case AI</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Kelola pendaftaran dan pemantauan implementasi kecerdasan artifisial.
          </p>
        </div>
        {canCreate && (
          <Button asChild>
            <Link to="/app/use-cases/new">+ Daftarkan Use Case</Link>
          </Button>
        )}
      </div>
      {query.isPending && (
        <p role="status" className="mb-4 text-sm text-muted-foreground">
          Memuat use case…
        </p>
      )}
      {query.isError && (
        <div role="alert" className="mb-4 rounded-md border p-4 text-sm text-destructive">
          Use case belum dapat dimuat.{" "}
          <button type="button" className="underline" onClick={() => void query.refetch()}>
            Coba lagi
          </button>
        </div>
      )}
      {!query.isError && (
        <section className="overflow-hidden rounded-md border bg-card">
          <div className="flex flex-wrap gap-3 border-b p-4">
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari nama produk atau organisasi..."
              aria-label="Cari use case"
              className="h-9 w-full text-xs sm:w-72"
            />
            <select
              aria-label="Filter sektor"
              className={selectCls}
              value={sector}
              onChange={(e) => setSector(e.target.value)}
            >
              <option value="">Semua sektor</option>
              {sectors.map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Filter risiko"
              className={selectCls}
              value={risk}
              onChange={(e) => setRisk(e.target.value)}
            >
              <option value="">Semua tingkat risiko</option>
              {["Rendah", "Sedang", "Tinggi", "Kritis"].map((s) => (
                <option key={s}>{s}</option>
              ))}
            </select>
            <select
              aria-label="Filter status"
              className={selectCls}
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Semua status</option>
              {registrationStatuses.map((s) => (
                <option key={s} value={s}>
                  {registrationStatusLabels[s]}
                </option>
              ))}
            </select>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1400px] table-fixed text-left text-xs">
              <colgroup>
                <col className="w-[320px]" />
                <col className="w-[120px]" />
                <col className="w-[160px]" />
                <col className="w-[115px]" />
                <col className="w-[115px]" />
                <col className="w-[115px]" />
                <col className="w-[115px]" />
                <col className="w-[155px]" />
                <col className="w-[115px]" />
                <col className="w-[70px]" />
              </colgroup>
              <thead className="border-b bg-background text-[10px] uppercase tracking-wider text-muted-foreground">
                <tr>
                  {[
                    "Nama Produk AI",
                    "Organisasi",
                    "Wilayah",
                    "Tingkat Risiko",
                    "Nilai Etika",
                    "Red Teaming",
                    "AI DevSecOps",
                    "Status Registrasi",
                    "Tanggal Pengajuan",
                    "Aksi",
                  ].map((h) => (
                    <th key={h} className="px-5 py-3.5 font-medium">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr
                    key={row.id}
                    className="cursor-pointer border-b last:border-0 hover:bg-background"
                    onClick={() => navigate({ to: "/app/use-cases/$id", params: { id: row.id } })}
                  >
                    <td className="px-5 py-4">
                      <p className="break-words font-medium">{row.name}</p>
                    </td>
                    <td className="px-5 py-4 text-muted-foreground">
                      {organizationDisplayName(row)}
                    </td>
                    <td className="break-words px-5 py-4 text-muted-foreground">
                      {formatUseCaseRegion(row)}
                    </td>
                    <td className="break-words px-3 py-4">
                      <span
                        className={`status max-w-full ${riskResults.isSuccess && ["Rendah", "Sedang", "Tinggi", "Kritis"].includes(assessedRisk(riskById.get(row.id))) ? riskClass(assessedRisk(riskById.get(row.id))) : "status-neutral"}`}
                        style={{ whiteSpace: "normal" }}
                      >
                        {riskResults.isPending
                          ? "Memuat…"
                          : riskResults.isError
                            ? "Tidak tersedia"
                            : assessedRisk(riskById.get(row.id))}
                      </span>
                    </td>
                    <td className="break-words px-3 py-4">
                      {ethicsResults.isPending
                        ? "Memuat…"
                        : ethicsResults.isError
                          ? "Tidak tersedia"
                          : assessedEthics(ethicsById.get(row.id))}
                    </td>
                    <td className="break-words px-3 py-4">
                      {redTeamResults.isPending
                        ? "Memuat…"
                        : redTeamResults.isError
                          ? "Tidak tersedia"
                          : assessedRedTeam(redTeamById.get(row.id))}
                    </td>
                    <td className="break-words px-3 py-4">
                      {devSecOpsResults.isPending
                        ? "Memuat…"
                        : devSecOpsResults.isError
                          ? "Tidak tersedia"
                          : assessedDevSecOps(devSecOpsById.get(row.id))}
                    </td>
                    <td className="px-5 py-4">
                      <span
                        className={`status max-w-full ${statusClass(registrationStatusLabels[row.registrationStatus])}`}
                        style={{ whiteSpace: "normal" }}
                      >
                        {registrationStatusLabels[row.registrationStatus]}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-5 py-4 text-muted-foreground">
                      {formatRegistrationDate(row.date)}
                    </td>
                    <td className="px-5 py-4">
                      <Link
                        to="/app/use-cases/$id"
                        params={{ id: row.id }}
                        className="font-medium text-primary hover:underline"
                        onClick={(e) => e.stopPropagation()}
                      >
                        Lihat detail
                      </Link>
                    </td>
                  </tr>
                ))}
                {!query.isPending && rows.length === 0 && (
                  <tr>
                    <td colSpan={10} className="px-5 py-12 text-center text-muted-foreground">
                      {list.length === 0 && !query.isPending ? (
                        <div className="space-y-3">
                          <p>
                            {isPlatform
                              ? "Belum ada use case AI yang terdaftar."
                              : "Belum ada use case AI yang terdaftar pada organisasi Anda."}
                          </p>
                          {canCreate && (
                            <Button asChild>
                              <Link to="/app/use-cases/new">Daftarkan Use Case AI</Link>
                            </Button>
                          )}
                        </div>
                      ) : (
                        "Tidak ada use case yang sesuai dengan pencarian."
                      )}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <div className="border-t px-5 py-3 text-[10px] text-muted-foreground">
            Menampilkan {rows.length} dari {list.length} use case
          </div>
        </section>
      )}
    </>
  );
}
