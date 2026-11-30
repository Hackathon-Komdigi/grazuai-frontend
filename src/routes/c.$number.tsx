import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/grazu/public-layout";
import { pageHead } from "@/lib/grazu-navigation";
import { grazuRequest } from "@/lib/grazu-api";
import {
  certificateLabels,
  certificateStatusLabels,
  type CertificateKind,
  type CertificateStatus,
} from "@/lib/certificates-api";

type Verification = {
  valid: boolean;
  status: CertificateStatus;
  certificateNumber: string;
  type: CertificateKind;
  useCaseTitle: string;
  organizationName: string;
  issuedAt: string;
  expiresAt: string;
  pdfUrl: string;
};

export const Route = createFileRoute("/c/$number")({
  head: () => pageHead("Verifikasi Sertifikat AI", "Periksa keaslian sertifikat AI GRAZU-AI."),
  component: CertificateVerification,
});

function CertificateVerification() {
  const { number } = Route.useParams();
  const query = useQuery({
    queryKey: ["certificate-verification", number],
    queryFn: ({ signal }) =>
      grazuRequest<Verification>(`/certificates/n/${encodeURIComponent(number)}/verify`, {
        signal,
      }),
    retry: false,
  });
  return (
    <PublicLayout>
      <div className="mx-auto max-w-2xl">
        <Link to="/explore" className="text-sm text-primary hover:underline">
          ← Kembali ke Eksplorasi
        </Link>
        <h1 className="mt-6 text-2xl font-semibold">Verifikasi Sertifikat AI</h1>
        {query.isPending && (
          <p role="status" className="mt-6">
            Memeriksa sertifikat…
          </p>
        )}
        {query.isError && (
          <div role="alert" className="mt-6 rounded-md border p-5">
            <p>Sertifikat dengan nomor {number} tidak dapat diverifikasi.</p>
            <button
              type="button"
              className="mt-3 text-sm text-primary underline"
              onClick={() => void query.refetch()}
            >
              Coba lagi
            </button>
          </div>
        )}
        {query.isSuccess && (
          <section className="mt-6 rounded-md border bg-card p-6">
            <p className="text-sm font-semibold text-primary">
              {query.data.valid
                ? "Sertifikat berlaku"
                : `Sertifikat ${certificateStatusLabels[query.data.status].toLowerCase()}`}
            </p>
            <dl className="mt-5 grid gap-4 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-muted-foreground">Nomor Sertifikat</dt>
                <dd className="mt-1 font-mono">{query.data.certificateNumber}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Jenis Sertifikat</dt>
                <dd className="mt-1">{certificateLabels[query.data.type]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Status</dt>
                <dd className="mt-1">{certificateStatusLabels[query.data.status]}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Organisasi</dt>
                <dd className="mt-1">{query.data.organizationName}</dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Tanggal Terbit</dt>
                <dd className="mt-1">
                  {new Date(query.data.issuedAt).toLocaleDateString("id-ID", { dateStyle: "long" })}
                </dd>
              </div>
              <div>
                <dt className="text-muted-foreground">Berlaku hingga</dt>
                <dd className="mt-1">
                  {new Date(query.data.expiresAt).toLocaleDateString("id-ID", {
                    dateStyle: "long",
                  })}
                </dd>
              </div>
              <div className="sm:col-span-2">
                <dt className="text-muted-foreground">Nama Produk AI</dt>
                <dd className="mt-1">{query.data.useCaseTitle}</dd>
              </div>
            </dl>
            <a
              href={query.data.pdfUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-6 inline-block text-sm font-medium text-primary underline"
            >
              Lihat PDF sertifikat asli
            </a>
          </section>
        )}
      </div>
    </PublicLayout>
  );
}
