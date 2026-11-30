import { useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useGrazuSession } from "@/lib/grazu-api";
import { pageHead } from "@/lib/grazu-navigation";
import { formatRegistrationDate } from "@/lib/use-cases";
import {
  certificateKinds,
  certificateLabels,
  certificateStatusLabels,
  certificatePdfUrl,
  listCertificates,
  type CertificateKind,
  type UseCaseCertificate,
} from "@/lib/certificates-api";

export const Route = createFileRoute("/app/certificate")({
  head: () => pageHead("Sertifikat Use Case AI", "Sertifikat yang diterbitkan untuk use case AI."),
  component: CertificateDashboard,
});

function CertificatePreview({ item }: { item: UseCaseCertificate }) {
  return (
    <Dialog>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline">
          Lihat Sertifikat
        </Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{certificateLabels[item.type]}</DialogTitle>
          <DialogDescription>
            {item.useCaseTitle} · {item.organizationName}
          </DialogDescription>
        </DialogHeader>
        <iframe
          title={`Sertifikat ${item.number}`}
          src={certificatePdfUrl(item.id)}
          className="h-[65vh] w-full rounded-md border"
        />
        <p className="text-xs text-muted-foreground">
          Nomor {item.number} · Diterbitkan {formatRegistrationDate(item.issuedAt)} oleh{" "}
          {item.issuedByName}.
        </p>
        <a
          className="text-sm text-primary underline"
          href={certificatePdfUrl(item.id)}
          download={`grazu-sertifikat-${item.serial}.pdf`}
        >
          Unduh PDF
        </a>
      </DialogContent>
    </Dialog>
  );
}

function CertificateDashboard() {
  const session = useGrazuSession();
  const query = useQuery({
    queryKey: ["certificates", session.data?.user.id],
    queryFn: ({ signal }) => listCertificates(signal),
    enabled: session.isSuccess,
    retry: false,
  });
  const [search, setSearch] = useState("");
  const [kind, setKind] = useState<CertificateKind | "">("");
  const items = query.data?.items ?? [];
  const filtered = items.filter(
    (item) =>
      (!kind || item.type === kind) &&
      (!search.trim() ||
        `${item.useCaseTitle} ${item.organizationName} ${certificateLabels[item.type]} ${item.number}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())),
  );

  return (
    <>
      <header className="mb-7">
        <h1 className="text-2xl font-semibold">Sertifikat Use Case AI</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Sertifikat yang telah diterbitkan untuk use case AI sesuai akses organisasi Anda.
        </p>
      </header>
      <section className="rounded-md border bg-card">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
          <div>
            <h2 className="text-sm font-semibold">Daftar Sertifikat</h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {items.length} sertifikat diterbitkan
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Cari sertifikat"
              placeholder="Cari produk atau organisasi…"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="h-9 w-60 max-w-full text-xs"
            />
            <select
              aria-label="Filter jenis sertifikat"
              className="h-9 rounded-md border bg-card px-3 text-xs"
              value={kind}
              onChange={(event) => setKind(event.target.value as CertificateKind | "")}
            >
              <option value="">Semua sertifikat</option>
              {certificateKinds.map((value) => (
                <option key={value} value={value}>
                  {certificateLabels[value]}
                </option>
              ))}
            </select>
          </div>
        </div>
        {query.isPending && (
          <p role="status" className="p-6 text-sm">
            Memuat sertifikat…
          </p>
        )}
        {query.isError && (
          <div role="alert" className="p-6 text-sm text-destructive">
            Sertifikat belum dapat dimuat.{" "}
            <button type="button" className="underline" onClick={() => void query.refetch()}>
              Coba lagi
            </button>
          </div>
        )}
        {query.isSuccess && (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[950px] text-xs">
              <thead className="bg-muted/50 text-left text-muted-foreground">
                <tr>
                  <th className="px-4 py-3 font-medium">Nama Produk AI</th>
                  <th className="px-4 py-3 font-medium">Organisasi</th>
                  <th className="px-4 py-3 font-medium">Jenis Sertifikat</th>
                  <th className="px-4 py-3 font-medium">Nomor Sertifikat</th>
                  <th className="px-4 py-3 font-medium">Tanggal Terbit</th>
                  <th className="px-4 py-3 font-medium">Berlaku hingga</th>
                  <th className="px-4 py-3 font-medium">Status</th>
                  <th className="px-4 py-3 font-medium">Diterbitkan Oleh</th>
                  <th className="px-4 py-3 font-medium">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((item) => (
                  <tr key={item.id} className="border-t align-top">
                    <td className="px-4 py-4 font-medium">
                      <Link
                        to="/app/use-cases/$id"
                        params={{ id: item.useCaseId }}
                        className="text-primary hover:underline"
                      >
                        {item.useCaseTitle}
                      </Link>
                    </td>
                    <td className="px-4 py-4">{item.organizationName}</td>
                    <td className="px-4 py-4">{certificateLabels[item.type]}</td>
                    <td className="px-4 py-4 font-mono">{item.number}</td>
                    <td className="px-4 py-4">{formatRegistrationDate(item.issuedAt)}</td>
                    <td className="px-4 py-4">
                      {new Date(item.expiresAt).toLocaleDateString("id-ID", {
                        dateStyle: "medium",
                      })}
                    </td>
                    <td className="px-4 py-4">{certificateStatusLabels[item.status]}</td>
                    <td className="px-4 py-4">{item.issuedByName}</td>
                    <td className="px-4 py-4">
                      <CertificatePreview item={item} />
                    </td>
                  </tr>
                ))}
                {filtered.length === 0 && (
                  <tr>
                    <td colSpan={9} className="px-4 py-10 text-center text-muted-foreground">
                      {items.length === 0
                        ? "Belum ada sertifikat yang diterbitkan untuk use case yang dapat Anda lihat."
                        : "Tidak ada sertifikat yang cocok dengan pencarian dan filter."}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </>
  );
}
