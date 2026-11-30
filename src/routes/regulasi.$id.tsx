import { createFileRoute, Link } from "@tanstack/react-router";
import { PublicLayout } from "@/components/grazu/public-layout";
import { LibraryViewerSelect } from "@/components/grazu/library-viewer";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/grazu-navigation";
import {
  categoryName,
  getRegulationFileUrl,
  libraryDocumentsFor,
  usePublicViewer,
  useRegulatoryDocuments,
} from "@/lib/regulations";

export const Route = createFileRoute("/regulasi/$id")({
  head: () =>
    pageHead(
      "Detail Regulasi",
      "Informasi dokumen peraturan, kebijakan, dan pedoman tata kelola kecerdasan artifisial.",
    ),
  component: LibraryDetail,
});

const fmtDate = (iso?: string) =>
  iso ? new Date(iso).toLocaleDateString("id-ID", { dateStyle: "long" }) : "—";

function LibraryDetail() {
  const { id } = Route.useParams();
  const viewer = usePublicViewer();
  // Hidden and missing documents share one state so URLs reveal nothing.
  const doc = libraryDocumentsFor(useRegulatoryDocuments(), viewer).find((d) => d.id === id);

  if (!doc)
    return (
      <PublicLayout>
        <div className="flex justify-end">
          <LibraryViewerSelect />
        </div>
        <div className="mx-auto max-w-md py-16 text-center">
          <h1 className="text-xl font-semibold">Dokumen tidak tersedia</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Dokumen tidak ditemukan atau memerlukan akses masuk dengan izin yang sesuai.
          </p>
          <div className="mt-6 flex justify-center gap-2">
            <Button asChild variant="outline">
              <Link to="/regulasi">Kembali ke katalog</Link>
            </Button>
            <Button asChild>
              <Link to="/signin">Masuk</Link>
            </Button>
          </div>
        </div>
      </PublicLayout>
    );

  const fileUrl = doc.fileName ? getRegulationFileUrl(doc.id) : undefined;
  const rows: [string, string][] = [
    ["Kategori", categoryName(doc.categoryId)],
    ["Nomor dokumen", doc.documentNumber ?? "—"],
    ["Tahun", doc.documentYear ? String(doc.documentYear) : "—"],
    ["Instansi penerbit", doc.issuingInstitution ?? "—"],
    ["Tanggal berlaku", fmtDate(doc.effectiveDate)],
    ["Dipublikasikan", fmtDate(doc.updatedAt)],
  ];
  return (
    <PublicLayout>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/regulasi" className="text-sm text-primary hover:underline">
          ← Regulasi & Pedoman
        </Link>
        <LibraryViewerSelect />
      </div>
      <article className="mt-6 max-w-3xl">
        <p className="text-xs font-medium text-primary">{categoryName(doc.categoryId)}</p>
        <h1 className="mt-2 text-3xl font-semibold leading-tight">{doc.title}</h1>
        <p className="mt-4 text-sm leading-7 text-muted-foreground">{doc.description}</p>
        <dl className="mt-8 grid gap-4 rounded-lg border p-5 text-sm sm:grid-cols-2">
          {rows.map(([k, v]) => (
            <div key={k}>
              <dt className="text-xs text-muted-foreground">{k}</dt>
              <dd className="mt-1 font-medium">{v}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-6 flex flex-wrap gap-3">
          {doc.sourceUrl && (
            <Button asChild variant="outline">
              <a href={doc.sourceUrl} target="_blank" rel="noopener noreferrer">
                Sumber resmi
              </a>
            </Button>
          )}
          {fileUrl ? (
            <Button asChild>
              <a href={fileUrl} download={doc.fileName}>
                Unduh {doc.fileName}
              </a>
            </Button>
          ) : doc.fileName ? (
            <p className="self-center text-xs text-muted-foreground">
              Berkas {doc.fileName} belum tersedia untuk diunduh.
            </p>
          ) : null}
        </div>
      </article>
    </PublicLayout>
  );
}
