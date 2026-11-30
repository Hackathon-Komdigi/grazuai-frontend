import { createFileRoute, Link } from "@tanstack/react-router";
import { MetricsSkeleton, RefreshNotice, TableSkeleton } from "@/components/grazu/loading";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Plus } from "lucide-react";
import { pageHead } from "@/lib/grazu-navigation";
import { Empty, Metric, PageHeader, selectCls } from "@/components/grazu/analytics-ui";
import { PolicyFileActions } from "@/components/grazu/policy-file-actions";
import { PolicyKnowledgeSearch } from "@/components/grazu/policy-knowledge-search";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { canManagePolicy, GrazuApiError, useGrazuSession } from "@/lib/grazu-api";
import {
  useMetadataCategories,
  useMetadataDocuments,
  useMetadataSummary,
  usePolicyLifecycle,
  type LifecycleAction,
  processingLabels,
  type MetadataRow,
} from "@/lib/policy-metadata-api";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import type { AccessLevel, PublicationStatus } from "@/lib/policy-api";

export const Route = createFileRoute("/app/policy/")({
  head: () =>
    pageHead("Regulasi & Pedoman", "Kelola dokumen regulasi dari layanan backend GRAZU-AI."),
  component: RegulationsPage,
});

const publicationLabels: Record<PublicationStatus, string> = {
  draft: "Draft",
  needs_review: "Perlu Ditinjau",
  published: "Terbit",
  archived: "Diarsipkan",
};
const accessLabels: Record<AccessLevel, string> = {
  public: "Publik",
  registered: "Pengguna Terdaftar",
  internal: "Internal",
};
const fmt = (value: string | null) =>
  value ? new Date(value).toLocaleDateString("id-ID", { dateStyle: "medium" }) : "—";
const statusClass = (status: PublicationStatus) =>
  status === "published"
    ? "status-success"
    : status === "needs_review"
      ? "status-warning"
      : "status-info";
const lifecycleLabels: Record<LifecycleAction, string> = {
  submit: "Ajukan Peninjauan",
  publish: "Terbitkan",
  archive: "Arsipkan",
};

function RegulationsPage() {
  const client = useQueryClient();
  const session = useGrazuSession();
  const manager = session.isSuccess && canManagePolicy(session.data);
  const canRead = session.isSuccess;
  const canPublish = session.isSuccess && session.data.permissions.includes("policy.publish");
  const lifecycle = usePolicyLifecycle();
  const sending = useRef(false);
  const [selected, setSelected] = useState<{
    document: MetadataRow;
    action: LifecycleAction;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [lifecycleError, setLifecycleError] = useState("");
  const [search, setSearch] = useState("");
  const [publication, setPublication] = useState("");
  const [access, setAccess] = useState("");
  const [category, setCategory] = useState("");
  const [indexing, setIndexing] = useState("");
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const categories = useMetadataCategories(canRead);
  const filters = {
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(manager && publication ? { publicationStatus: publication } : {}),
    ...(access ? { accessLevel: access } : {}),
    ...(category ? { categoryId: category } : {}),
    ...(indexing ? { processingStatus: indexing } : {}),
    page,
    pageSize,
  };
  const query = useMetadataDocuments(
    filters,
    session.isSuccess ? session.data : undefined,
    manager ? "admin" : "reader",
    canRead,
  );
  const summary = useMetadataSummary(filters, manager ? session.data : undefined);
  const documents = query.data?.data ?? [];
  const workActive = documents.some(
    (document) =>
      document.processing_status === "queued" || document.processing_status === "processing",
  );
  const wasActive = useRef(false);
  useEffect(() => {
    if (wasActive.current && !workActive)
      void client.invalidateQueries({ queryKey: ["policy-metadata-summary"] });
    wasActive.current = workActive;
  }, [workActive, client]);
  const pageCount = Math.max(1, Math.ceil((query.data?.total ?? 0) / pageSize));
  const visible = documents;

  const fileActions = ({ document }: { document: MetadataRow }) => {
    const versionId = manager ? document.current_version_id : document.readerVersionId;
    const filename = manager ? document.currentFilename : document.readerFilename;
    const mimeType = manager ? document.currentMimeType : document.readerMimeType;
    return (
      <PolicyFileActions
        menu
        documentId={document.id}
        admin={manager}
        title={document.title}
        file={
          versionId && filename && mimeType
            ? {
                versionId,
                originalFilename: filename,
                mimeType,
                versionNumber: manager
                  ? document.current_version
                  : (document.readerVersionNumber ?? 0),
              }
            : null
        }
        unavailableMessage={
          manager
            ? "Belum ada berkas atau versi."
            : "Berkas pembaca menunggu versi indeks aktif yang valid."
        }
      >
        <DropdownMenuItem asChild>
          <Link to="/app/policy/$id" params={{ id: document.id }}>
            Lihat Detail
          </Link>
        </DropdownMenuItem>
        {manager &&
          (document.access_level !== "internal" ||
            session.data?.permissions.includes("policy.internal.read")) && (
            <DropdownMenuItem asChild>
              <Link to="/app/policy/$id/edit" params={{ id: document.id }}>
                Edit
              </Link>
            </DropdownMenuItem>
          )}
        <LifecycleButton document={document} />
      </PolicyFileActions>
    );
  };

  function LifecycleButton({ document }: { document: MetadataRow }) {
    const internalAllowed =
      document.access_level !== "internal" ||
      session.data?.permissions.includes("policy.internal.read");
    const action =
      document.publication_status === "draft" && manager
        ? "submit"
        : document.publication_status === "needs_review" && canPublish
          ? "publish"
          : document.publication_status === "published" && canPublish
            ? "archive"
            : null;
    if (!action || !internalAllowed) return null;
    return (
      <DropdownMenuItem
        disabled={lifecycle.isPending}
        onSelect={() => {
          setTimeout(() => {
            setSelected({ document, action });
            setReason("");
            setLifecycleError("");
          }, 0);
        }}
      >
        {lifecycleLabels[action]}
      </DropdownMenuItem>
    );
  }

  async function changePublication() {
    if (!selected || sending.current || !reason.trim()) return;
    sending.current = true;
    setLifecycleError("");
    try {
      await lifecycle.mutateAsync({
        id: selected.document.id,
        action: selected.action,
        expectedStatus: selected.document.publication_status,
        reason: reason.trim(),
      });
      setSelected(null);
      toast.success("Status publikasi diperbarui.");
    } catch (error) {
      setLifecycleError(
        error instanceof GrazuApiError
          ? [error.message, ...error.details.map((detail) => detail.message)].join(" · ")
          : error instanceof Error
            ? error.message
            : "Status publikasi gagal diperbarui.",
      );
    } finally {
      sending.current = false;
    }
  }

  return (
    <>
      <div className="mb-6 flex flex-wrap items-start justify-between gap-4">
        <PageHeader title="Regulasi & Pedoman" subtitle="Regulasi dan pedoman tata kelola AI." />
        {manager && (
          <Button asChild className="h-11">
            <Link to="/app/policy/new">
              <Plus className="h-4 w-4" /> Tambah Dokumen
            </Link>
          </Button>
        )}
      </div>

      {session.isPending ? (
        <TableSkeleton toolbar cardsOnMobile label="Memeriksa sesi…" />
      ) : !canRead ? (
        <div role={session.isError ? "alert" : "status"} className="border p-6 text-sm">
          <p>
            {session.isError
              ? session.error.message
              : "Sesi tidak dapat diperiksa. Silakan masuk kembali."}
          </p>
          <Button asChild variant="outline" className="mt-4">
            <Link to="/signin">Masuk</Link>
          </Button>
        </div>
      ) : (
        <>
          <PolicyKnowledgeSearch
            scope={
              session.isSuccess
                ? `${session.data.user.id}:${session.data.permissions.slice().sort().join(",")}`
                : "anonymous"
            }
            categories={categories.data?.items ?? []}
            documents={documents}
          />
          {manager && (
            <section className="mb-6" aria-label="Ringkasan dokumen sesuai filter">
              <p className="mb-3 text-xs text-muted-foreground">
                Jumlah dokumen pada seluruh hasil filter.
              </p>
              {summary.isPending ? (
                <MetricsSkeleton />
              ) : summary.isError && !summary.data ? (
                <p role="alert" className="text-sm text-destructive">
                  Ringkasan gagal dimuat: {summary.error.message}{" "}
                  <Button variant="link" onClick={() => void summary.refetch()}>
                    Coba Lagi
                  </Button>
                </p>
              ) : (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <Metric label="Total Dokumen" value={summary.data?.totalDocuments ?? "…"} />
                  <Metric label="Dokumen Terbit" value={summary.data?.publishedDocuments ?? "…"} />
                  <Metric
                    label="Dokumen Perlu Ditinjau"
                    value={summary.data?.needsReviewDocuments ?? "…"}
                  />
                  <Metric
                    label="Dokumen Siap Retrieval"
                    value={summary.data?.retrievalReadyDocuments ?? "…"}
                  />
                </div>
              )}
            </section>
          )}
          <p className="mb-4 text-sm text-muted-foreground">
            Versi unggahan saat ini dan versi indeks tetap terpisah. Kegagalan proses ulang tidak
            menghapus indeks aktif sebelumnya.
          </p>
          {categories.isError && (
            <p role="alert" className="mb-4 text-sm text-destructive">
              Kategori gagal dimuat: {categories.error.message}{" "}
              <Button variant="link" onClick={() => void categories.refetch()}>
                Coba Lagi
              </Button>
            </p>
          )}
          <div className="mb-2 min-h-5" aria-busy={query.isFetching && !!query.data}>
            {query.data && (
              <RefreshNotice
                fetching={query.isFetching}
                error={query.error}
                retry={() => void query.refetch()}
              />
            )}
          </div>
          <div className="mb-6 grid gap-3 rounded-md border bg-card p-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Cari
              <Input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Judul, nomor, ringkasan, instansi"
                className="h-11"
              />
            </label>
            {manager && (
              <label className="grid gap-1 text-xs font-medium text-muted-foreground">
                Status Publikasi
                <select
                  className={selectCls}
                  value={publication}
                  onChange={(event) => {
                    setPublication(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Semua</option>
                  {Object.entries(publicationLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            )}
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Tingkat Akses
              <select
                className={selectCls}
                value={access}
                onChange={(event) => {
                  setAccess(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua</option>
                {Object.entries(accessLabels)
                  .filter(
                    ([value]) =>
                      value !== "internal" ||
                      session.data?.permissions.includes("policy.internal.read"),
                  )
                  .map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Kategori
              <select
                className={selectCls}
                value={category}
                onChange={(event) => {
                  setCategory(event.target.value);
                  setPage(1);
                }}
                disabled={categories.isPending || (categories.isError && !categories.data)}
              >
                <option value="">Semua</option>
                {categories.data?.items.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid gap-1 text-xs font-medium text-muted-foreground">
              Status Pemrosesan
              <select
                className={selectCls}
                value={indexing}
                onChange={(event) => {
                  setIndexing(event.target.value);
                  setPage(1);
                }}
              >
                <option value="">Semua</option>
                {Object.entries(processingLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {query.isPending ? (
            <TableSkeleton columns={8} cardsOnMobile label="Memuat dokumen regulasi…" />
          ) : query.isError && !query.data ? (
            <div role="alert" className="rounded-md border bg-card p-6 text-sm">
              <p className="font-medium">Data regulasi belum tersedia</p>
              <p className="mt-1 break-all text-muted-foreground">{query.error.message}</p>
              <Button variant="outline" className="mt-4 h-11" onClick={() => void query.refetch()}>
                Coba Lagi
              </Button>
            </div>
          ) : visible.length === 0 ? (
            <Empty text="Tidak ada dokumen backend yang sesuai dengan filter." />
          ) : (
            <>
              <div className="hidden overflow-x-auto rounded-md border bg-card md:block">
                <table className="w-full text-left text-xs">
                  <thead className="border-b text-muted-foreground">
                    <tr>
                      <th className="p-3 font-medium">Dokumen</th>
                      <th className="p-3 font-medium">Kategori</th>
                      <th className="p-3 font-medium">Publikasi</th>
                      <th className="p-3 font-medium">Akses</th>
                      <th className="p-3 font-medium">Versi</th>
                      <th className="p-3 font-medium">Pemrosesan</th>
                      <th className="p-3 font-medium">Diperbarui</th>
                      <th className="w-16 p-3 text-right font-medium">Aksi</th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map((document) => (
                      <tr key={document.id} className="border-b last:border-0">
                        <td className="max-w-72 p-3">
                          <Link
                            to="/app/policy/$id"
                            params={{ id: document.id }}
                            className="font-medium hover:underline"
                          >
                            {document.title}
                          </Link>
                          <p className="mt-0.5 break-all text-muted-foreground">
                            {document.document_number || document.id}
                          </p>
                        </td>
                        <td className="max-w-36 break-all p-3">{document.category_name}</td>
                        <td className="p-3">
                          <span className={`status ${statusClass(document.publication_status)}`}>
                            {publicationLabels[document.publication_status]}
                          </span>
                        </td>
                        <td className="p-3">{accessLabels[document.access_level]}</td>
                        <td className="p-3">
                          Saat ini: {document.current_version || "—"}
                          <p className="mt-1 break-all text-muted-foreground">
                            Versi indeks (ID): {document.indexed_version_id ?? "Belum ada"}
                          </p>
                        </td>
                        <td className="p-3">
                          {document.processing_status === "queued"
                            ? "Antrean pemrosesan"
                            : processingLabels[document.processing_status]}
                        </td>
                        <td className="p-3 whitespace-nowrap">{fmt(document.updated_at)}</td>
                        <td className="w-16 p-3">
                          <div className="flex justify-end">{fileActions({ document })}</div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="grid gap-3 md:hidden">
                {visible.map((document) => (
                  <article key={document.id} className="rounded-md border bg-card p-4 text-sm">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <Link
                          to="/app/policy/$id"
                          params={{ id: document.id }}
                          className="font-medium hover:underline"
                        >
                          {document.title}
                        </Link>
                        <p className="mt-1 break-all text-xs text-muted-foreground">
                          {document.document_number || document.id}
                        </p>
                      </div>
                    </div>
                    <div className="mt-3 flex flex-wrap gap-2">
                      <span className={`status ${statusClass(document.publication_status)}`}>
                        {publicationLabels[document.publication_status]}
                      </span>
                      <span className="status status-info">
                        {accessLabels[document.access_level]}
                      </span>
                      <span className="status status-info">
                        {processingLabels[document.processing_status]}
                      </span>
                    </div>
                    <p className="mt-3 break-all text-xs text-muted-foreground">
                      Kategori {document.category_name} · versi unggahan{" "}
                      {document.current_version || "—"} · versi indeks (ID):{" "}
                      {document.indexed_version_id ?? "Belum ada"}
                    </p>
                    <div className="mt-3 flex flex-wrap gap-2">{fileActions({ document })}</div>
                  </article>
                ))}
              </div>
            </>
          )}
          {query.isSuccess && (query.data.total > 0 || page > 1) && (
            <nav
              aria-label="Paginasi dokumen"
              className="mt-4 flex items-center justify-between gap-3"
            >
              <Button
                variant="outline"
                className="h-11"
                disabled={page <= 1 || query.isFetching}
                onClick={() => setPage((value) => value - 1)}
              >
                Sebelumnya
              </Button>
              <span className="text-xs text-muted-foreground">
                Halaman {page} dari {pageCount}
              </span>
              <Button
                variant="outline"
                className="h-11"
                disabled={page >= pageCount || query.isFetching}
                onClick={() => setPage((value) => value + 1)}
              >
                Berikutnya
              </Button>
            </nav>
          )}
        </>
      )}
      <Dialog
        open={selected !== null}
        onOpenChange={(open) => {
          if (!open && !lifecycle.isPending) setSelected(null);
        }}
      >
        <DialogContent>
          <DialogTitle>
            {selected ? lifecycleLabels[selected.action] : "Publikasi Dokumen"}
          </DialogTitle>
          <DialogDescription>
            {selected?.document.title}. Perubahan ini hanya mengubah publikasi dokumen.
          </DialogDescription>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              void changePublication();
            }}
            className="grid gap-4"
          >
            <Label htmlFor="publication-reason">Alasan</Label>
            <Textarea
              id="publication-reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              required
              maxLength={2000}
              disabled={lifecycle.isPending}
            />
            {lifecycleError && (
              <p role="alert" className="text-sm text-destructive">
                {lifecycleError}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                disabled={lifecycle.isPending}
                onClick={() => setSelected(null)}
              >
                Batal
              </Button>
              <Button type="submit" disabled={lifecycle.isPending || !reason.trim()}>
                {lifecycle.isPending
                  ? "Menyimpan…"
                  : selected
                    ? lifecycleLabels[selected.action]
                    : "Simpan"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
