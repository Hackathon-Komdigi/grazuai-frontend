import { createFileRoute, Link } from "@tanstack/react-router";
import { useMemo, useState } from "react";
import { PublicLayout } from "@/components/grazu/public-layout";
import { Metric, Panel } from "@/components/grazu/analytics-ui";
import { pageHead } from "@/lib/grazu-navigation";
import { useUseCases } from "@/lib/use-cases";
import { count, regionOf } from "@/lib/adoption";
import { documentTypes } from "@/lib/policy-metadata-api";
import { listPublicComplianceDocuments } from "@/lib/public-regulatory-documents";
import { useQuery } from "@tanstack/react-query";
import {
  certificateKinds,
  certificateLabels,
  certificateStatusLabels,
  certificatePublicUrl,
  certificatePdfUrl,
  listPublicCertificates,
  type CertificateKind,
  type CertificateStatus,
  type PublicCertificate,
} from "@/lib/certificates-api";

export const Route = createFileRoute("/explore")({
  head: () =>
    pageHead(
      "Eksplorasi Adopsi AI Indonesia",
      "Informasi publik mengenai perkembangan pemanfaatan kecerdasan artifisial yang bertanggung jawab.",
    ),
  component: Explore,
});

const emptyCertificates: PublicCertificate[] = [];

function Bars({ data }: { data: [string, number][] }) {
  const max = Math.max(1, ...data.map((d) => d[1]));
  return (
    <ul className="grid gap-3">
      {data.map(([k, v]) => (
        <li key={k} className="grid grid-cols-[8rem_1fr_2rem] items-center gap-3 text-xs">
          <span className="truncate">{k}</span>
          <span className="h-2 rounded-sm bg-muted">
            <span
              className="block h-2 rounded-sm bg-primary"
              style={{ width: `${(v / max) * 100}%` }}
            />
          </span>
          <span className="text-right tabular-nums">{v}</span>
        </li>
      ))}
    </ul>
  );
}

export function PublicCertificates() {
  type SortKey =
    "useCaseTitle" | "organizationName" | "type" | "number" | "issuedAt" | "expiresAt" | "status";
  const [search, setSearch] = useState("");
  const [organization, setOrganization] = useState("");
  const [kind, setKind] = useState<CertificateKind | "">("");
  const [status, setStatus] = useState<CertificateStatus | "">("");
  const [sortKey, setSortKey] = useState<SortKey | null>(null);
  const [sortDirection, setSortDirection] = useState<"ascending" | "descending">("ascending");
  const [pageSize, setPageSize] = useState(10);
  const [page, setPage] = useState(1);
  const query = useQuery({
    queryKey: ["public-certificates"],
    queryFn: ({ signal }) => listPublicCertificates(signal),
    retry: false,
  });
  const certificates = query.data?.items ?? emptyCertificates;
  const organizations = useMemo(
    () =>
      [...new Set(certificates.map((item) => item.organizationName))].sort((a, b) =>
        a.localeCompare(b, "id"),
      ),
    [certificates],
  );
  const filtered = useMemo(() => {
    const term = search.trim().toLocaleLowerCase("id");
    const matches = certificates.filter(
      (item) =>
        (!organization || item.organizationName === organization) &&
        (!kind || item.type === kind) &&
        (!status || item.status === status) &&
        (!term ||
          [
            item.useCaseTitle,
            item.organizationName,
            certificateLabels[item.type],
            item.number,
          ].some((value) => value.toLocaleLowerCase("id").includes(term))),
    );
    if (!sortKey) return matches;
    const value = (item: PublicCertificate) =>
      sortKey === "type"
        ? certificateLabels[item.type]
        : sortKey === "status"
          ? certificateStatusLabels[item.status]
          : item[sortKey];
    return [...matches].sort((a, b) => {
      const result =
        sortKey === "issuedAt" || sortKey === "expiresAt"
          ? new Date(value(a)).getTime() - new Date(value(b)).getTime()
          : String(value(a)).localeCompare(String(value(b)), "id", {
              sensitivity: "base",
              numeric: true,
            });
      return (sortDirection === "ascending" ? result : -result) || a.id.localeCompare(b.id);
    });
  }, [certificates, search, organization, kind, status, sortKey, sortDirection]);
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const visible = filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const changeSort = (key: SortKey) => {
    if (sortKey === key)
      setSortDirection((direction) => (direction === "ascending" ? "descending" : "ascending"));
    else {
      setSortKey(key);
      setSortDirection("ascending");
    }
    setPage(1);
  };
  const sortHeader = (key: SortKey, label: string) => (
    <th className="px-4 py-3 font-medium" aria-sort={sortKey === key ? sortDirection : "none"}>
      <button
        type="button"
        onClick={() => changeSort(key)}
        className="inline-flex items-center gap-1 text-left hover:text-foreground focus-visible:rounded-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
      >
        {label}
        <span aria-hidden="true">
          {sortKey === key ? (sortDirection === "ascending" ? "↑" : "↓") : "↕"}
        </span>
      </button>
    </th>
  );
  const controlClass =
    "h-9 min-w-0 rounded-md border border-input bg-background px-3 text-sm text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";
  return (
    <section className="mb-6 rounded-md border bg-card" aria-labelledby="public-certificates-title">
      <div className="border-b px-4 py-4">
        <h2 id="public-certificates-title" className="text-sm font-semibold">
          Sertifikat AI yang Diterbitkan
        </h2>
        <p className="mt-1 text-xs text-muted-foreground">
          Lihat sertifikat dari semua organisasi dan periksa keasliannya langsung di GRAZU-AI.
        </p>
      </div>
      {query.isPending && (
        <p className="p-4 text-sm" role="status">
          Memuat sertifikat…
        </p>
      )}
      {query.isError && (
        <p className="p-4 text-sm" role="alert">
          Sertifikat belum dapat dimuat.{" "}
          <button
            className="text-primary underline"
            type="button"
            onClick={() => void query.refetch()}
          >
            Coba lagi
          </button>
        </p>
      )}
      {query.isSuccess && query.data.items.length === 0 && (
        <p className="p-4 text-sm text-muted-foreground">
          Belum ada sertifikat AI yang diterbitkan.
        </p>
      )}
      {query.isSuccess && query.data.items.length > 0 && (
        <>
          <div className="grid gap-3 border-b p-4 sm:grid-cols-2 lg:grid-cols-[minmax(14rem,2fr)_repeat(3,minmax(10rem,1fr))]">
            <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">
              Cari sertifikat
              <input
                className={controlClass}
                type="search"
                value={search}
                placeholder="Produk, organisasi, jenis, atau nomor"
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </label>
            <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">
              Organisasi
              <select
                className={controlClass}
                value={organization}
                onChange={(event) => {
                  setOrganization(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua organisasi</option>
                {organizations.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">
              Jenis sertifikat
              <select
                className={controlClass}
                value={kind}
                onChange={(event) => {
                  setKind(event.target.value as CertificateKind | "");
                  setPage(1);
                }}
              >
                <option value="">Semua jenis</option>
                {certificateKinds.map((type) => (
                  <option key={type} value={type}>
                    {certificateLabels[type]}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs text-muted-foreground">
              Status
              <select
                className={controlClass}
                value={status}
                onChange={(event) => {
                  setStatus(event.target.value as CertificateStatus | "");
                  setPage(1);
                }}
              >
                <option value="">Semua status</option>
                {(Object.entries(certificateStatusLabels) as [CertificateStatus, string][]).map(
                  ([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-left text-xs">
              <thead className="bg-muted/50 text-muted-foreground">
                <tr>
                  {sortHeader("useCaseTitle", "Nama Produk AI")}
                  {sortHeader("organizationName", "Organisasi")}
                  {sortHeader("type", "Jenis Sertifikat")}
                  {sortHeader("number", "Nomor Sertifikat")}
                  {sortHeader("issuedAt", "Tanggal Terbit")}
                  {sortHeader("expiresAt", "Berlaku hingga")}
                  {sortHeader("status", "Status")}
                  <th className="px-4 py-3 font-medium">Sertifikat</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((item) => (
                  <tr key={item.id} className="border-t align-top">
                    <td className="px-4 py-4 font-medium">{item.useCaseTitle}</td>
                    <td className="px-4 py-4">{item.organizationName}</td>
                    <td className="px-4 py-4">{certificateLabels[item.type]}</td>
                    <td className="px-4 py-4 font-mono">{item.number}</td>
                    <td className="px-4 py-4">
                      {new Date(item.issuedAt).toLocaleDateString("id-ID", { dateStyle: "medium" })}
                    </td>
                    <td className="px-4 py-4">
                      {new Date(item.expiresAt).toLocaleDateString("id-ID", {
                        dateStyle: "medium",
                      })}
                    </td>
                    <td className="px-4 py-4">{certificateStatusLabels[item.status]}</td>
                    <td className="px-4 py-4 whitespace-nowrap">
                      <a
                        className="text-primary underline"
                        href={certificatePublicUrl(item.serial)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Verifikasi
                      </a>
                      <span className="mx-2 text-muted-foreground">·</span>
                      <a
                        className="text-primary underline"
                        href={certificatePdfUrl(item.id)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        PDF
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {filtered.length === 0 && (
            <p className="px-4 py-5 text-sm text-muted-foreground">
              Tidak ada sertifikat yang cocok dengan pencarian atau filter.
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-xs text-muted-foreground">
            <span role="status">
              Menampilkan {filtered.length === 0 ? 0 : (currentPage - 1) * pageSize + 1}–
              {Math.min(currentPage * pageSize, filtered.length)} dari {filtered.length} sertifikat
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex items-center gap-2">
                Per halaman
                <select
                  className={`${controlClass} w-20`}
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
              <span>
                Halaman {currentPage} dari {totalPages}
              </span>
              <button
                type="button"
                className="rounded-md border px-3 py-2 text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={currentPage <= 1}
                onClick={() => setPage(currentPage - 1)}
              >
                Sebelumnya
              </button>
              <button
                type="button"
                className="rounded-md border px-3 py-2 text-foreground disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                disabled={currentPage >= totalPages}
                onClick={() => setPage(currentPage + 1)}
              >
                Berikutnya
              </button>
            </div>
          </div>
        </>
      )}
    </section>
  );
}

function PublicGovernanceDocuments() {
  const query = useQuery({
    queryKey: ["public-compliance-documents"],
    queryFn: ({ signal }) => listPublicComplianceDocuments(signal),
    retry: false,
  });
  return (
    <Panel
      title="Informasi Tata Kelola AI"
      note="Dokumen Kepatuhan Regulasi yang terbit dan dapat diakses publik"
      className="public-governance-panel"
    >
      {query.isPending && (
        <p className="text-sm text-muted-foreground" role="status">
          Memuat dokumen regulasi…
        </p>
      )}
      {query.isError && (
        <p className="text-sm" role="alert">
          Dokumen regulasi belum dapat dimuat.{" "}
          <button
            type="button"
            className="text-primary underline"
            onClick={() => void query.refetch()}
          >
            Coba lagi
          </button>
        </p>
      )}
      {query.isSuccess && query.data.length === 0 && (
        <p className="text-sm text-muted-foreground">
          Belum ada dokumen Kepatuhan Regulasi yang diterbitkan untuk publik.
        </p>
      )}
      {query.isSuccess && query.data.length > 0 && (
        <ul className="grid gap-4 md:grid-cols-2">
          {query.data.map((document) => {
            const number = [
              document.regulationNumber && `No. ${document.regulationNumber}`,
              document.regulationYear && `Tahun ${document.regulationYear}`,
            ]
              .filter(Boolean)
              .join(" ");
            const type =
              documentTypes[document.type as keyof typeof documentTypes] ?? document.type;
            const fileUrl = document.readerVersionId
              ? `/api/v1/regulatory/documents/${encodeURIComponent(document.id)}/download?versionId=${encodeURIComponent(document.readerVersionId)}&disposition=inline`
              : null;
            return (
              <li key={document.id} className="border-t pt-3">
                <p className="text-sm font-medium">
                  {fileUrl ? (
                    <a
                      href={fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-link hover:underline"
                    >
                      {document.title}
                    </a>
                  ) : (
                    document.title
                  )}{" "}
                  <span className="status status-success ml-2">Terbit</span>
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {type}
                  {number ? ` · ${number}` : ""}
                  {fileUrl ? " · Buka berkas dokumen." : " · Berkas belum tersedia untuk publik."}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      <p className="mt-6 text-sm">
        Pelajari lebih lanjut di{" "}
        <Link to="/knowledge" className="font-medium text-link hover:underline">
          Pusat Pengetahuan GRAZU-AI
        </Link>
        .
      </p>
    </Panel>
  );
}

function Explore() {
  // Hanya agregat — tidak menampilkan nama organisasi, temuan, atau endpoint.
  const list = useUseCases();
  const sort = (m: Map<string, number>) => [...m].sort((a, b) => b[1] - a[1]);
  return (
    <PublicLayout>
      <header className="mb-8 flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-semibold">Eksplorasi Adopsi AI Indonesia</h1>
          <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground">
            Informasi publik mengenai perkembangan pemanfaatan kecerdasan artifisial yang
            bertanggung jawab.
          </p>
        </div>
      </header>
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Metric label="Use case terdaftar" value={list.length} />
        <Metric label="Sektor" value={new Set(list.map((u) => u.sector)).size} />
        <Metric label="Provinsi" value={new Set(list.map((u) => u.province)).size} />
        <Metric
          label="Registrasi disetujui"
          value={list.filter((u) => u.registrationStatus === "approved").length}
        />
      </div>
      <PublicCertificates />
      <div className="mb-6 grid gap-6 lg:grid-cols-2">
        <Panel title="Distribusi Sektor">
          <Bars data={sort(count(list, (u) => u.sector))} />
        </Panel>
        <Panel title="Distribusi Wilayah">
          <Bars data={sort(count(list, (u) => regionOf(u.province)))} />
        </Panel>
      </div>
      <PublicGovernanceDocuments />
    </PublicLayout>
  );
}
