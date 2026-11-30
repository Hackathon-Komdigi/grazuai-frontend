import { useRef, useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { FormSkeleton } from "./loading";
import { ArrowLeft, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Popover, PopoverAnchor, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { PolicyFilePicker } from "./policy-file-picker";
import { PolicyTaxonomyMenu, TaxonomyChevron, taxonomyControlClass } from "./policy-taxonomy-menu";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { selectCls } from "@/components/grazu/analytics-ui";
import { type AccessLevel, type PolicyDocumentInput } from "@/lib/policy-api";

import { canManagePolicy, useGrazuSession, GrazuApiError } from "@/lib/grazu-api";
import {
  documentTypes,
  useMetadataDocumentTypes,
  useCreateMetadataCategory,
  useCreateMetadataDocumentType,
  useMetadataCategories,
  useCreateMetadata,
  useUploadPolicyVersion,
  validatePolicyFile,
  useUpdateMetadata,
  policyFileSignature,
  type MetadataDetail,
} from "@/lib/policy-metadata-api";

type Errors = Partial<
  Record<"title" | "category_id" | "document_year" | "source_url" | "file", string>
>;

const normalizeName = (value: string) =>
  value.trim().replace(/\s+/g, " ").toLocaleLowerCase("id-ID");

const toInput = (d?: MetadataDetail): PolicyDocumentInput => ({
  title: d?.title ?? "",
  description: d?.summary ?? "",
  category_id: d?.categoryId ?? "",
  access_level: d?.accessLevel ?? "registered",
  document_number: d?.regulationNumber ?? null,
  document_year: d?.regulationYear ?? null,
  issuing_institution: d?.issuingInstitution ?? null,
  publication_date: d?.publicationDate ?? null,
  effective_date: d?.effectiveDate ?? null,
  source_url: d?.officialSourceUrl ?? null,
});

export function PolicyDocumentForm({ document }: { document?: MetadataDetail }) {
  const editing = Boolean(document);
  const navigate = useNavigate();
  const session = useGrazuSession();
  const manager = session.isSuccess && canManagePolicy(session.data);
  const liveCategories = useMetadataCategories(manager);
  const liveTypes = useMetadataDocumentTypes(manager);
  const categories = liveCategories.data?.items;
  const types = liveTypes.data?.items;
  const createCategory = useCreateMetadataCategory();
  const createType = useCreateMetadataDocumentType();
  const canCreateTaxonomy =
    session.isSuccess && session.data.permissions.includes("policy.category.manage");
  const create = useCreateMetadata();
  const update = useUpdateMetadata();
  const uploadVersion = useUploadPolicyVersion();
  const [draftId, setDraftId] = useState<string | null>(null);
  const uploadAttempt = useRef<{ signature: string; notes: string; key: string } | null>(null);
  const submitting = useRef(false);
  const [documentType, setDocumentType] = useState(document?.type ?? "pedoman");
  const [documentTypeId, setDocumentTypeId] = useState<string | undefined>();
  const [categoryIds, setCategoryIds] = useState<string[]>(
    document?.categoryIds?.length
      ? document.categoryIds
      : document?.categoryId
        ? [document.categoryId]
        : [],
  );
  const [categoryOpen, setCategoryOpen] = useState(false);
  const [typeOpen, setTypeOpen] = useState(false);
  const [taxonomyDialog, setTaxonomyDialog] = useState<"category" | "type" | null>(null);
  const [taxonomyName, setTaxonomyName] = useState("");
  const [taxonomyError, setTaxonomyError] = useState("");
  const [backendError, setBackendError] = useState("");
  const [form, setForm] = useState<PolicyDocumentInput>(() => toInput(document));
  const [file, setFile] = useState<File | null>(null);
  const [changeNote, setChangeNote] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [saving, setSaving] = useState(false);
  const errorSummary = useRef<HTMLDivElement>(null);

  const set = <K extends keyof PolicyDocumentInput>(key: K, value: PolicyDocumentInput[K]) =>
    setForm((current) => ({ ...current, [key]: value }));
  const text = (key: keyof PolicyDocumentInput) => (value: string) =>
    set(key, (value.trim() ? value : null) as never);

  function validate(): Errors {
    const next: Errors = {};
    if (!form.title.trim()) next.title = "Judul wajib diisi.";
    if (!categoryIds.length) next.category_id = "Pilih minimal satu kategori dokumen.";
    if (
      form.document_year != null &&
      (!Number.isInteger(form.document_year) || form.document_year < 1 || form.document_year > 9999)
    )
      next.document_year = "Tahun tidak valid.";
    if (form.source_url && !/^https?:\/\//.test(form.source_url))
      next.source_url = "URL harus diawali http:// atau https://.";
    if (!editing || file) {
      const invalid = validatePolicyFile(file);
      if (invalid) next.file = invalid;
    }
    return next;
  }
  const toggleCategory = (id: string) =>
    setCategoryIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    );
  async function saveTaxonomy() {
    if (createCategory.isPending || createType.isPending) return;
    const name = taxonomyName.trim();
    if (name.length < 2 || name.length > 200) {
      setTaxonomyError("Nama harus 2–200 karakter.");
      return;
    }
    if (
      taxonomyDialog === "category" &&
      categories?.some((item) => normalizeName(item.name) === normalizeName(name))
    ) {
      setTaxonomyError("Kategori sudah ada.");
      return;
    }
    if (
      taxonomyDialog === "type" &&
      types?.some((item) => normalizeName(item.name) === normalizeName(name))
    ) {
      setTaxonomyError("Jenis dokumen sudah ada.");
      return;
    }
    try {
      if (taxonomyDialog === "category") {
        const saved = await createCategory.mutateAsync(name);
        setCategoryIds((current) =>
          current.includes(saved.id) ? current : [...current, saved.id],
        );
      } else if (taxonomyDialog === "type") {
        const saved = await createType.mutateAsync(name);
        setDocumentType(saved.code);
        setDocumentTypeId(saved.id);
      }
      setTaxonomyDialog(null);
      setTaxonomyName("");
      setTaxonomyError("");
      setCategoryOpen(false);
      setTypeOpen(false);
    } catch (error) {
      setTaxonomyError(error instanceof Error ? error.message : "Gagal menyimpan.");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (submitting.current || !manager) return;
    const next = validate();
    setErrors(next);
    if (Object.keys(next).length) {
      requestAnimationFrame(() => errorSummary.current?.focus());
      return;
    }
    submitting.current = true;
    setBackendError("");
    setSaving(true);
    try {
      if (document) {
        const saved = await update.mutateAsync({
          id: document.id,
          input: {
            ...form,
            category_id: categoryIds[0] ?? "",
            categoryIds,
            type: documentType,
            ...(documentTypeId ? { documentTypeId } : {}),
            tags: document.tags,
          },
        });
        toast.success("Dokumen diperbarui.");
        void navigate({ to: "/app/policy/$id", params: { id: saved.id } });
      } else {
        const savedId =
          draftId ??
          (
            await create.mutateAsync({
              ...form,
              category_id: categoryIds[0] ?? "",
              categoryIds,
              type: documentType,
              ...(documentTypeId ? { documentTypeId } : {}),
              tags: [],
            })
          ).id;
        setDraftId(savedId);
        if (!file) throw new Error("Pilih berkas PDF atau DOCX untuk draft ini.");
        const signature = await policyFileSignature(file, changeNote);
        if (!uploadAttempt.current || uploadAttempt.current.signature !== signature)
          uploadAttempt.current = { signature, notes: changeNote.trim(), key: crypto.randomUUID() };
        await uploadVersion.mutateAsync({
          documentId: savedId,
          file,
          changeNotes: uploadAttempt.current.notes,
          expectedCurrentVersionId: "",
          key: uploadAttempt.current.key,
        });
        toast.success(
          "Berkas tersimpan. Pemrosesan masuk antrean. Lihat status job pada detail dokumen.",
        );
        void navigate({ to: "/app/policy/$id", params: { id: savedId } });
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "Dokumen gagal disimpan.";
      setBackendError(
        error instanceof GrazuApiError
          ? [
              message,
              ...error.details.map((detail) => `${detail.field ?? ""}: ${detail.message}`),
            ].join(" · ")
          : message,
      );
      toast.error(message);
    } finally {
      submitting.current = false;
      setSaving(false);
    }
  }

  if (session.isPending) return <FormSkeleton />;
  if (!manager)
    return (
      <div className="max-w-3xl border p-6 text-sm" role="status">
        <h1 className="mb-3 text-2xl font-semibold">Tambah Dokumen Regulasi</h1>
        <p>
          {session.isPending
            ? "Memeriksa sesi…"
            : session.isError
              ? session.error.message
              : "Penyimpanan metadata memerlukan izin policy.manage."}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/signin">Masuk</Link>
        </Button>
      </div>
    );

  return (
    <form
      onSubmit={(e) => void submit(e)}
      noValidate
      className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,7fr)_minmax(280px,3fr)]"
    >
      <div className="min-w-0 xl:col-span-2">
        <Link
          to={document ? "/app/policy/$id" : "/app/policy"}
          params={document ? { id: document.id } : {}}
          className="mb-3 inline-flex min-h-11 items-center gap-1 text-sm text-muted-foreground hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" /> {document ? "Detail dokumen" : "Regulasi & Pedoman"}
        </Link>
        <h1 className="text-2xl font-semibold">
          {editing ? "Edit Dokumen Regulasi" : "Tambah Dokumen Regulasi"}
        </h1>
        <p className="mt-1 text-sm text-muted-foreground">
          {editing
            ? "Perbarui metadata. Berkas asli dan indeks aktif tetap dipertahankan."
            : "Simpan metadata draft dan berkas PDF/DOCX. Pemrosesan akan masuk antrean."}
        </p>
      </div>
      <div className="min-w-0">
        {backendError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {backendError}
          </p>
        )}
        {liveCategories.isError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {liveCategories.error.message}{" "}
            <Button type="button" variant="link" onClick={() => void liveCategories.refetch()}>
              Coba Lagi
            </Button>
          </p>
        )}
        {liveTypes.isError && (
          <p role="alert" className="mt-4 text-sm text-destructive">
            {liveTypes.error.message}{" "}
            <Button type="button" variant="link" onClick={() => void liveTypes.refetch()}>
              Coba Lagi
            </Button>
          </p>
        )}
        {liveCategories.isSuccess && !categories?.length && (
          <p role="status" className="mt-4 text-sm text-muted-foreground">
            Belum ada kategori aktif. Hubungi pengelola untuk menambahkan kategori sebelum menyimpan
            metadata.
          </p>
        )}
        {draftId && (
          <p role="status" className="mt-4 text-sm">
            Metadata draft sudah tersimpan. Jika unggahan gagal, coba kembali pada draft yang sama.{" "}
            <Link to="/app/policy/$id" params={{ id: draftId }} className="text-primary underline">
              Buka draft {draftId}
            </Link>
          </p>
        )}
        {Object.keys(errors).length > 0 && (
          <div
            ref={errorSummary}
            tabIndex={-1}
            role="alert"
            className="mt-4 rounded-md border p-3 text-sm"
          >
            <p className="font-medium">Periksa isian berikut:</p>
            <ul className="mt-2 list-disc pl-5">
              {Object.entries(errors).map(([key, message]) => (
                <li key={key}>
                  <a
                    className="underline"
                    href={`#${({ title: "pd-title", category_id: "pd-cat", document_year: "pd-year", source_url: "pd-url", file: "pd-file" } as Record<string, string>)[key]}`}
                  >
                    {message}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        <fieldset disabled={saving || (!editing && Boolean(draftId))} className="contents">
          <section className="grid gap-5 rounded-md border bg-card p-4 sm:grid-cols-2 sm:p-5">
            <Field id="pd-title" label="Judul" error={errors.title} wide>
              <Input
                id="pd-title"
                value={form.title}
                onChange={(e) => set("title", e.target.value)}
                aria-invalid={!!errors.title}
                aria-describedby={errors.title ? "pd-title-error" : undefined}
              />
            </Field>
            <Field id="pd-desc" label="Ringkasan" wide>
              <Textarea
                id="pd-desc"
                rows={4}
                value={form.description}
                onChange={(e) => set("description", e.target.value)}
              />
            </Field>
            <Field id="pd-cat" label="Kategori" error={errors.category_id}>
              <Popover open={categoryOpen} onOpenChange={setCategoryOpen}>
                <PopoverAnchor asChild>
                  <div
                    className={`${taxonomyControlClass} flex-wrap gap-1 p-0.5 focus-within:ring-1 focus-within:ring-ring`}
                  >
                    {categoryIds.map((id) => {
                      const name =
                        categories?.find((item) => item.id === id)?.name ??
                        document?.categories?.find((item) => item.id === id)?.name ??
                        "Kategori tidak tersedia";
                      return (
                        <Badge
                          key={id}
                          variant="secondary"
                          className="max-w-full gap-1 px-2 py-1 font-normal"
                        >
                          <span className="min-w-0 truncate" title={name}>
                            {name}
                          </span>
                          <button
                            type="button"
                            className="inline-flex size-5 shrink-0 items-center justify-center rounded-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
                            aria-label={`Hapus kategori ${name}`}
                            onClick={() => toggleCategory(id)}
                          >
                            <X className="size-3" />
                          </button>
                        </Badge>
                      );
                    })}
                    <PopoverTrigger asChild>
                      <button
                        id="pd-cat"
                        type="button"
                        aria-label={categoryIds.length ? "Tambah kategori" : "Pilih kategori"}
                        aria-invalid={!!errors.category_id}
                        aria-describedby={errors.category_id ? "pd-cat-error" : undefined}
                        disabled={liveCategories.isPending || liveCategories.isError}
                        className="flex h-8 min-w-10 flex-1 items-center justify-between gap-2 rounded-sm px-2.5 text-left text-sm outline-none disabled:opacity-50"
                      >
                        {categoryIds.length ? (
                          <span className="sr-only">Tambah kategori</span>
                        ) : (
                          <span className="rounded bg-teal-50 px-2 py-0.5 text-xs font-medium text-teal-800 dark:bg-teal-950 dark:text-teal-200">
                            Pilih kategori
                          </span>
                        )}
                        <TaxonomyChevron />
                      </button>
                    </PopoverTrigger>
                  </div>
                </PopoverAnchor>
                <PopoverContent
                  align="start"
                  side="bottom"
                  className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
                >
                  <PolicyTaxonomyMenu
                    items={(categories ?? []).map((item) => ({
                      value: item.id,
                      label: item.name,
                      search: item.slug,
                    }))}
                    selected={categoryIds}
                    onSelect={toggleCategory}
                    onCreate={
                      canCreateTaxonomy
                        ? () => {
                            setCategoryOpen(false);
                            setTaxonomyDialog("category");
                          }
                        : undefined
                    }
                    searchPlaceholder="Cari kategori…"
                    emptyMessage="Kategori tidak ditemukan."
                  />
                </PopoverContent>
              </Popover>
            </Field>
            <Field id="pd-type" label="Jenis Dokumen">
              <Popover open={typeOpen} onOpenChange={setTypeOpen}>
                <PopoverTrigger asChild>
                  <button
                    id="pd-type"
                    type="button"
                    disabled={liveTypes.isPending || liveTypes.isError}
                    className={`${taxonomyControlClass} justify-between gap-2 px-3 text-left disabled:opacity-50`}
                  >
                    <span className="min-w-0 truncate">
                      {types?.find((type) => type.code === documentType)?.name ??
                        document?.documentTypeName ??
                        documentTypes[documentType as keyof typeof documentTypes] ??
                        "Pilih jenis dokumen"}
                    </span>
                    <TaxonomyChevron />
                  </button>
                </PopoverTrigger>
                <PopoverContent
                  align="start"
                  side="bottom"
                  className="w-[var(--radix-popover-trigger-width)] max-w-[calc(100vw-2rem)] p-0"
                >
                  <PolicyTaxonomyMenu
                    items={(types ?? []).map((item) => ({ value: item.code, label: item.name }))}
                    selected={[documentType]}
                    onSelect={(code) => {
                      setDocumentType(code);
                      setDocumentTypeId(types?.find((type) => type.code === code)?.id);
                      setTypeOpen(false);
                    }}
                    onCreate={
                      canCreateTaxonomy
                        ? () => {
                            setTypeOpen(false);
                            setTaxonomyDialog("type");
                          }
                        : undefined
                    }
                    searchPlaceholder="Cari jenis dokumen…"
                    emptyMessage="Jenis dokumen tidak ditemukan."
                  />
                </PopoverContent>
              </Popover>
            </Field>
            <Field id="pd-access" label="Tingkat Akses">
              <select
                id="pd-access"
                className={`${selectCls} h-10 text-sm`}
                value={form.access_level}
                onChange={(e) => set("access_level", e.target.value as AccessLevel)}
              >
                <option value="public">Publik</option>
                <option value="registered">Pengguna Terdaftar</option>
                {session.data?.permissions.includes("policy.internal.read") && (
                  <option value="internal">Internal</option>
                )}
              </select>
            </Field>
            <Field id="pd-number" label="Nomor Regulasi">
              <Input
                id="pd-number"
                value={form.document_number ?? ""}
                onChange={(e) => text("document_number")(e.target.value)}
              />
            </Field>
            <Field id="pd-year" label="Tahun" error={errors.document_year}>
              <Input
                id="pd-year"
                aria-invalid={!!errors.document_year}
                aria-describedby={errors.document_year ? "pd-year-error" : undefined}
                type="number"
                inputMode="numeric"
                value={form.document_year ?? ""}
                onChange={(e) =>
                  set("document_year", e.target.value === "" ? null : Number(e.target.value))
                }
              />
            </Field>
            <Field id="pd-inst" label="Instansi Penerbit">
              <Input
                id="pd-inst"
                value={form.issuing_institution ?? ""}
                onChange={(e) => text("issuing_institution")(e.target.value)}
              />
            </Field>
            <Field id="pd-eff" label="Tanggal Berlaku">
              <Input
                id="pd-eff"
                type="date"
                value={form.effective_date ?? ""}
                onChange={(e) => text("effective_date")(e.target.value)}
              />
            </Field>
            <Field id="pd-pub" label="Tanggal Publikasi">
              <Input
                id="pd-pub"
                type="date"
                value={form.publication_date ?? ""}
                onChange={(e) => text("publication_date")(e.target.value)}
              />
            </Field>
            <Field id="pd-url" label="URL Sumber Resmi" error={errors.source_url} wide>
              <Input
                id="pd-url"
                aria-invalid={!!errors.source_url}
                aria-describedby={errors.source_url ? "pd-url-error" : undefined}
                type="url"
                value={form.source_url ?? ""}
                onChange={(e) => text("source_url")(e.target.value)}
              />
            </Field>
          </section>
        </fieldset>
        {!editing && (
          <section className="mt-6 grid gap-4 rounded-md border bg-card p-4 sm:p-5">
            <h2 className="text-sm font-medium">Berkas Dokumen</h2>
            <Field id="pd-file" label="Berkas PDF/DOCX (maksimal 20 MB)" error={errors.file}>
              <PolicyFilePicker
                id="pd-file"
                file={file}
                onChange={setFile}
                disabled={saving}
                error={errors.file}
              />
            </Field>
            {!editing && (
              <p className="text-sm text-muted-foreground">
                Berkas asli disimpan sebagai versi immutable. Job ekstraksi akan mengantre.
                Embedding dan pengindeksan adalah tahap berikutnya.
              </p>
            )}
            {file && (
              <Field id="pd-note" label="Catatan">
                <Input
                  id="pd-note"
                  placeholder="Tambahkan catatan mengenai dokumen ini (opsional)"
                  maxLength={2000}
                  disabled={saving}
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value)}
                />
              </Field>
            )}
          </section>
        )}

        <div className="mt-6 flex justify-end gap-2">
          <Button asChild variant="outline" className="h-11">
            <Link
              to={document ? "/app/policy/$id" : "/app/policy"}
              params={document ? { id: document.id } : {}}
            >
              Batal
            </Link>
          </Button>
          <Button
            type="submit"
            className="h-11"
            disabled={
              saving ||
              (!editing &&
                !draftId &&
                (liveCategories.isPending ||
                  liveCategories.isError ||
                  !categories?.length ||
                  liveTypes.isPending ||
                  liveTypes.isError ||
                  !types?.length))
            }
          >
            {saving
              ? uploadVersion.isPending
                ? "Mengunggah berkas…"
                : "Menyimpan metadata…"
              : editing
                ? "Simpan Perubahan"
                : draftId
                  ? "Coba Unggah Kembali"
                  : "Simpan Dokumen"}
          </Button>
        </div>
      </div>
      <aside className="min-w-0 space-y-4" aria-label="Informasi dokumen">
        <section className="rounded-md border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Ringkasan Dokumen</h2>
          <dl className="mt-4 space-y-3 text-sm">
            <div>
              <dt className="text-xs text-muted-foreground">Judul</dt>
              <dd className="mt-0.5 break-words">{form.title.trim() || "Belum diisi"}</dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Jenis dokumen</dt>
              <dd className="mt-0.5">
                {types?.find((type) => type.code === documentType)?.name ??
                  documentTypes[documentType as keyof typeof documentTypes] ??
                  documentType}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Kategori</dt>
              <dd className="mt-0.5 break-words">
                {categoryIds.length
                  ? categoryIds
                      .map(
                        (id) =>
                          categories?.find((item) => item.id === id)?.name ??
                          document?.categories?.find((item) => item.id === id)?.name ??
                          "Tidak tersedia",
                      )
                      .join(", ")
                  : "Belum dipilih"}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-muted-foreground">Tingkat akses</dt>
              <dd className="mt-0.5">
                {
                  { public: "Publik", registered: "Pengguna Terdaftar", internal: "Internal" }[
                    form.access_level
                  ]
                }
              </dd>
            </div>
            {form.publication_date && (
              <div>
                <dt className="text-xs text-muted-foreground">Tanggal publikasi</dt>
                <dd className="mt-0.5">{form.publication_date}</dd>
              </div>
            )}
            <div>
              <dt className="text-xs text-muted-foreground">Berkas</dt>
              <dd className="mt-0.5 break-all">
                {file
                  ? `${file.name} · ${(file.size / 1024 / 1024).toFixed(1)} MB`
                  : (document?.currentFile?.originalFilename ?? "Belum dipilih")}
              </dd>
            </div>
          </dl>
        </section>
        <section className="rounded-md border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Panduan Kategori</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Kategori menentukan modul GRAZU-AI yang dapat menggunakan dokumen ini sebagai sumber
            pengetahuan. Satu dokumen dapat digunakan oleh beberapa modul.
          </p>
        </section>
        <section className="rounded-md border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Informasi Pemrosesan</h2>
          <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-sm text-muted-foreground">
            {[
              "Upload dokumen",
              "Ekstraksi Docling",
              "Chunking dokumen",
              "Embedding",
              "Indexing Qdrant",
              "Dokumen siap digunakan sesuai status publikasi dan hak akses",
            ].map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </section>
        <section className="rounded-md border bg-card p-4 sm:p-5">
          <h2 className="text-sm font-semibold">Informasi Keamanan</h2>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            Akses dokumen mengikuti tingkat akses, status publikasi, dan izin pengguna yang berlaku.
          </p>
        </section>
      </aside>
      <Dialog
        open={taxonomyDialog !== null}
        onOpenChange={(open) => {
          if (!open) {
            setTaxonomyDialog(null);
            setTaxonomyError("");
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {taxonomyDialog === "category" ? "Tambah Kategori Baru" : "Tambah Jenis Dokumen"}
            </DialogTitle>
            <DialogDescription>
              Nama tersimpan dan dapat digunakan kembali pada dokumen lain.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Label htmlFor="taxonomy-name">
              {taxonomyDialog === "category" ? "Nama Kategori" : "Nama Jenis Dokumen"}
            </Label>
            <Input
              id="taxonomy-name"
              maxLength={200}
              value={taxonomyName}
              onKeyDown={(event) => {
                if (event.key === "Enter") {
                  event.preventDefault();
                  void saveTaxonomy();
                }
              }}
              onChange={(event) => {
                setTaxonomyName(event.target.value);
                setTaxonomyError("");
              }}
              aria-invalid={!!taxonomyError}
            />
            {taxonomyError && (
              <p role="alert" className="text-xs text-destructive">
                {taxonomyError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setTaxonomyDialog(null)}>
              Batal
            </Button>
            <Button
              type="button"
              disabled={createCategory.isPending || createType.isPending}
              onClick={() => void saveTaxonomy()}
            >
              {taxonomyDialog === "category" ? "Simpan Kategori" : "Simpan Jenis"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </form>
  );
}

function Field({
  id,
  label,
  error,
  wide,
  children,
}: {
  id: string;
  label: string;
  error?: string | undefined;
  wide?: boolean;
  children: ReactNode;
}) {
  return (
    <div className={`min-w-0 space-y-2 ${wide ? "sm:col-span-2" : ""}`}>
      <Label htmlFor={id}>{label}</Label>
      {children}
      {error && (
        <p id={`${id}-error`} role="alert" className="text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}
