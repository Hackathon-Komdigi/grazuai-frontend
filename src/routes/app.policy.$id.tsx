import { createFileRoute, Link } from "@tanstack/react-router";
import { useRef, useState } from "react";
import { ArrowLeft } from "lucide-react";
import { toast } from "sonner";
import { pageHead } from "@/lib/grazu-navigation";
import { canManagePolicy, GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import {
  documentTypes,
  processingLabels,
  useMetadataDetail,
  usePolicyLifecycle,
  usePolicyVersions,
  type LifecycleAction,
} from "@/lib/policy-metadata-api";
import { PolicyFileActions } from "@/components/grazu/policy-file-actions";
import { PolicyProcessing } from "@/components/grazu/policy-processing";
import { PolicyVersionUpload } from "@/components/grazu/policy-version-upload";
import { Button } from "@/components/ui/button";
import { ContentSkeleton, DetailSkeleton, RefreshNotice } from "@/components/grazu/loading";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import type { PublicationStatus } from "@/lib/policy-api";

export const Route = createFileRoute("/app/policy/$id")({
  head: () =>
    pageHead("Detail Dokumen Regulasi", "Metadata dan status publikasi dokumen regulasi."),
  component: RegulationDetailPage,
});

const publicationLabels: Record<PublicationStatus, string> = {
  draft: "Draft",
  needs_review: "Perlu Ditinjau",
  published: "Terbit",
  archived: "Diarsipkan",
};
const lifecycleLabels: Record<LifecycleAction, string> = {
  submit: "Ajukan Peninjauan",
  publish: "Terbitkan",
  archive: "Arsipkan",
};
const fmt = (value: string | null) =>
  value
    ? new Date(value).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "—";

function RegulationDetailPage() {
  const { id } = Route.useParams();
  const session = useGrazuSession();
  const anonymous =
    session.isError && session.error instanceof GrazuApiError && session.error.status === 401;
  const enabled = session.isSuccess || anonymous;
  const query = useMetadataDetail(id, session.isSuccess ? session.data : undefined, enabled);
  const lifecycle = usePolicyLifecycle();
  const sending = useRef(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const document = query.data;
  const manager = session.isSuccess && canManagePolicy(session.data);
  const versions = usePolicyVersions(id, manager);
  const publisher = session.isSuccess && session.data.permissions.includes("policy.publish");
  const internalAllowed =
    document?.accessLevel !== "internal" ||
    session.data?.permissions.includes("policy.internal.read");
  const action: LifecycleAction | null = !internalAllowed
    ? null
    : document?.publicationStatus === "draft" && manager
      ? "submit"
      : document?.publicationStatus === "needs_review" && publisher
        ? "publish"
        : document?.publicationStatus === "published" && publisher
          ? "archive"
          : null;

  async function transition() {
    if (!document || !action || !reason.trim() || sending.current) return;
    sending.current = true;
    setError("");
    try {
      await lifecycle.mutateAsync({
        id: document.id,
        action,
        expectedStatus: document.publicationStatus,
        reason: reason.trim(),
      });
      setReason("");
      toast.success("Status publikasi diperbarui.");
    } catch (cause) {
      setError(
        cause instanceof GrazuApiError
          ? [cause.message, ...cause.details.map((detail) => detail.message)].join(" · ")
          : cause instanceof Error
            ? cause.message
            : "Status gagal diperbarui.",
      );
    } finally {
      sending.current = false;
    }
  }

  if (session.isPending || (enabled && query.isPending)) return <DetailSkeleton />;
  if (!enabled || !document)
    return (
      <div role="alert" className="rounded-md border bg-card p-6 text-sm">
        <p className="font-medium">Dokumen tidak tersedia</p>
        <p className="mt-1 text-muted-foreground">
          {!enabled && session.isError
            ? session.error.message
            : (query.error?.message ?? "Dokumen tidak ditemukan.")}
        </p>
        {query.isError && (
          <Button variant="outline" className="mt-4 mr-2 h-11" onClick={() => void query.refetch()}>
            Coba lagi
          </Button>
        )}
        <Button asChild variant="outline" className="mt-4 h-11">
          <Link to="/app/policy">Kembali ke daftar</Link>
        </Button>
      </div>
    );

  const metadata: [string, string][] = [
    ["ID", document.id],
    ["Nomor regulasi", document.regulationNumber ?? "—"],
    ["Tahun", document.regulationYear?.toString() ?? "—"],
    ["Instansi", document.issuingInstitution ?? "—"],
    [
      "Kategori",
      document.categories?.map((category) => category.name).join(", ") || document.categoryId,
    ],
    [
      "Jenis dokumen",
      document.documentTypeName ??
        documentTypes[document.type as keyof typeof documentTypes] ??
        document.type,
    ],
    ["Tanggal publikasi", document.publicationDate ?? "—"],
    ["Tanggal berlaku", document.effectiveDate ?? "—"],
    [
      "Tingkat akses",
      { public: "Publik", registered: "Pengguna Terdaftar", internal: "Internal" }[
        document.accessLevel
      ],
    ],
    ["Tag", document.tags.join(", ") || "—"],
    ["Dibuat", fmt(document.createdAt)],
    ["Diperbarui", fmt(document.updatedAt)],
  ];
  return (
    <>
      <RefreshNotice fetching={false} error={query.error} retry={() => void query.refetch()} />
      <Link
        to="/app/policy"
        className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" /> Regulasi & Pedoman
      </Link>
      <h1 className="text-2xl font-semibold">{document.title}</h1>
      <p className="mt-1 max-w-3xl whitespace-pre-wrap text-sm text-muted-foreground">
        {document.summary ?? "Ringkasan belum tersedia."}
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <span className="status status-info">{publicationLabels[document.publicationStatus]}</span>
        <span className="status status-info">{processingLabels[document.processingStatus]}</span>
      </div>
      {manager && internalAllowed && (
        <Button asChild variant="outline" className="mt-4 h-11">
          <Link to="/app/policy/$id/edit" params={{ id }}>
            Edit Metadata
          </Link>
        </Button>
      )}
      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="rounded-md border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-medium">Metadata</h2>
          <dl className="mt-4 grid gap-4 text-sm sm:grid-cols-2">
            {metadata.map(([label, value]) => (
              <div key={label} className="min-w-0">
                <dt className="text-xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 break-all">{value}</dd>
              </div>
            ))}
          </dl>
          {document.officialSourceUrl && (
            <a
              href={document.officialSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-4 inline-flex min-h-11 items-center text-sm text-primary hover:underline"
            >
              Buka sumber resmi
            </a>
          )}
        </section>
        {manager && (
          <section className="rounded-md border bg-card p-4 sm:p-5 lg:col-start-1 lg:row-start-2">
            <h2 className="text-sm font-medium">Versi Dokumen</h2>
            {versions.isPending ? (
              <ContentSkeleton label="Memuat versi…" />
            ) : versions.isError && !versions.data ? (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {versions.error.message}
              </p>
            ) : versions.data?.items.length ? (
              <div className="mt-4 grid gap-4">
                <RefreshNotice
                  fetching={false}
                  error={versions.error}
                  retry={() => void versions.refetch()}
                />
                {versions.data.items.map((version) => (
                  <article
                    key={version.versionId}
                    className="grid gap-3 rounded-md border p-3 text-sm"
                  >
                    <p>
                      Versi {version.versionNumber} · {version.fileSize.toLocaleString("id-ID")}{" "}
                      byte · {processingLabels[version.processingStatus]}
                      {version.versionId === document.currentVersionId
                        ? " · Unggahan saat ini"
                        : ""}
                      {version.versionId === document.indexedVersionId ? " · Versi indeks" : ""}
                    </p>
                    <p className="break-all text-xs text-muted-foreground">
                      SHA-256: {version.sha256}
                    </p>
                    {version.changeNotes && (
                      <p className="whitespace-pre-wrap text-xs">{version.changeNotes}</p>
                    )}
                    <PolicyFileActions
                      documentId={id}
                      file={version}
                      admin
                      title={document.title}
                    />
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted-foreground">Belum ada versi.</p>
            )}
          </section>
        )}
        <aside className="space-y-6 lg:col-start-2 lg:row-start-1 lg:row-span-2">
          {manager && internalAllowed && (
            <PolicyProcessing documentId={id} versionId={document.currentVersionId} />
          )}
          {manager && internalAllowed && (
            <PolicyVersionUpload documentId={id} currentVersionId={document.currentVersionId} />
          )}
          <section className="rounded-md border bg-card p-4 sm:p-5">
            <h2 className="text-sm font-medium">Dokumen Asli</h2>
            <div className="mt-4">
              <PolicyFileActions
                documentId={id}
                admin={manager}
                title={document.title}
                file={manager ? document.currentFile : document.readerFile}
                unavailableMessage={
                  manager
                    ? "Belum ada berkas atau versi dokumen."
                    : "Berkas pembaca belum tersedia. Akses dibuka hanya untuk versi indeks aktif yang valid."
                }
              />
            </div>
            <p className="mt-3 break-all text-xs text-muted-foreground">
              Versi unggahan saat ini: {document.currentVersionId ?? "—"}. Versi indeks:{" "}
              {document.indexedVersionId ?? "—"}.
            </p>
          </section>
          <section className="rounded-md border bg-card p-4 sm:p-5">
            <h2 className="text-sm font-medium">Alur Publikasi</h2>
            {error && (
              <p role="alert" className="mt-3 text-sm text-destructive">
                {error}
              </p>
            )}
            {action ? (
              <form
                className="mt-4 grid gap-3"
                onSubmit={(event) => {
                  event.preventDefault();
                  void transition();
                }}
              >
                <Label htmlFor="detail-publication-reason">Alasan</Label>
                <Textarea
                  id="detail-publication-reason"
                  required
                  maxLength={2000}
                  value={reason}
                  onChange={(event) => setReason(event.target.value)}
                  disabled={lifecycle.isPending}
                />
                <Button className="h-11" disabled={lifecycle.isPending || !reason.trim()}>
                  {lifecycle.isPending ? "Menyimpan…" : lifecycleLabels[action]}
                </Button>
              </form>
            ) : (
              <p className="mt-3 text-xs text-muted-foreground">
                Tidak ada aksi yang tersedia untuk status atau izin ini.
              </p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
