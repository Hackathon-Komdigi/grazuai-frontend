import { Link, useNavigate } from "@tanstack/react-router";
import { useRef, useState, type ReactNode } from "react";
import { ArrowLeft, FileText, Upload, X } from "lucide-react";
import { toast } from "sonner";
import { useDemoRole } from "@/lib/demo-roles";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { CategoryCombobox } from "@/components/grazu/category-combobox";
import { selectCls } from "@/components/grazu/analytics-ui";
import { formatSize } from "@/lib/documents";
import {
  accessLabels,
  categoryName,
  categoryIdByName,
  publicationLabels,
  REGULATION_MAX_FILE_BYTES,
  regulationActions,
  regulationPermissions,
  useRegulatoryCategories,
  validateRegulationDraft,
  validateRegulationFile,
  type AccessLevel,
  type PublicationStatus,
  type RegulationDraft,
  type RegulatoryDocument,
} from "@/lib/regulations";

const accessHelp: Record<AccessLevel, string> = {
  public: "Dokumen dapat diakses oleh seluruh pengunjung, termasuk pengguna yang belum login.",
  registered: "Dokumen hanya dapat diakses oleh pengguna yang telah login dan memiliki izin.",
  internal: "Dokumen hanya dapat diakses oleh administrator atau petugas dengan izin khusus.",
};
type Action = PublicationStatus;
const actionCopy: Record<Action, { title: string; body: string; cta: string }> = {
  draft: {
    title: "Simpan sebagai draft?",
    body: "Dokumen disimpan sebagai Draft dan belum dapat diakses pengguna.",
    cta: "Simpan Draft",
  },
  needs_review: {
    title: "Ajukan peninjauan?",
    body: "Dokumen akan berstatus Perlu Ditinjau hingga disetujui oleh pihak berwenang.",
    cta: "Ajukan Peninjauan",
  },
  published: {
    title: "Terbitkan dokumen?",
    body: "Anda menyetujui penerbitan dokumen. Akses mengikuti Tingkat Akses; berkas tidak disimpan permanen dan belum diindeks.",
    cta: "Terbitkan",
  },
  archived: {
    title: "Simpan sebagai arsip?",
    body: "Dokumen disimpan sebagai Diarsipkan dan tidak tersedia bagi pengguna.",
    cta: "Simpan Arsip",
  },
};

function Field({
  id,
  label,
  required,
  error,
  hint,
  children,
}: {
  id: string;
  label: string;
  required?: boolean;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
}) {
  return (
    <div>
      <Label htmlFor={id}>
        {label}
        {required && <span className="text-destructive"> *</span>}
      </Label>
      {children}
      {hint && !error && <p className="mt-1 text-xs text-muted-foreground">{hint}</p>}
      {error && (
        <p role="alert" className="mt-1 text-xs text-destructive">
          {error}
        </p>
      )}
    </div>
  );
}

export function RegulationForm({ doc }: { doc?: RegulatoryDocument }) {
  const editing = !!doc;
  const { role } = useDemoRole();
  const perm = regulationPermissions(role);
  const navigate = useNavigate();
  const categories = useRegulatoryCategories();
  const inputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [fileError, setFileError] = useState("");
  const [dragging, setDragging] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [confirmBack, setConfirmBack] = useState(false);
  const [changeNote, setChangeNote] = useState("");
  const [f, setF] = useState({
    title: doc?.title ?? "",
    description: doc?.description ?? "",
    categoryId: doc?.categoryId ?? "",
    documentNumber: doc?.documentNumber ?? "",
    documentYear: doc?.documentYear ? String(doc.documentYear) : "",
    issuingInstitution: doc?.issuingInstitution ?? "",
    effectiveDate: doc?.effectiveDate ?? "",
    sourceUrl: doc?.sourceUrl ?? "",
    publicationStatus: (doc?.publicationStatus ?? "draft") as PublicationStatus,
    accessLevel: (doc?.accessLevel ?? "public") as AccessLevel,
    internalNotes: doc?.internalNotes ?? "",
  });
  const backTo = () =>
    doc
      ? navigate({ to: "/app/policy/$id", params: { id: doc.id } })
      : navigate({ to: "/app/policy" });
  const [errors, setErrors] = useState<Partial<Record<string, string>>>({});
  const [confirm, setConfirm] = useState<Action | null>(null);
  const set = (k: keyof typeof f, v: string) => {
    setDirty(true);
    setF((p) => ({ ...p, [k]: v }));
    setErrors((e) => ({ ...e, [k]: "" }));
  };

  const pick = (picked?: File) => {
    if (!picked) return;
    const err = validateRegulationFile(picked.name, picked.size, picked.type || undefined);
    if (err) {
      setFileError(err);
      return;
    }
    setFileError("");
    setFile(picked);
    setDirty(true);
    setErrors((e) => ({ ...e, fileName: "" }));
    if (!f.title.trim()) set("title", picked.name.replace(/\.[^.]+$/, "").replace(/[-_]+/g, " "));
  };

  const draft = (status: PublicationStatus): RegulationDraft => ({
    title: f.title.trim(),
    description: f.description.trim(),
    categoryId: f.categoryId,
    publicationStatus: status,
    accessLevel: f.accessLevel,
    indexingStatus: "not_indexed",
    ...(perm.viewInternalNotes &&
      f.internalNotes.trim() && { internalNotes: f.internalNotes.trim() }),
    ...(f.documentNumber.trim() && { documentNumber: f.documentNumber.trim() }),
    ...(f.documentYear.trim() && { documentYear: Number(f.documentYear) }),
    ...(f.issuingInstitution.trim() && { issuingInstitution: f.issuingInstitution.trim() }),
    ...(f.effectiveDate && { effectiveDate: f.effectiveDate }),
    ...(f.sourceUrl.trim() && { sourceUrl: f.sourceUrl.trim() }),
    ...(file
      ? { fileName: file.name, fileSize: file.size, fileMimeType: file.type }
      : doc?.fileName && {
          fileName: doc.fileName,
          fileSize: doc.fileSize ?? 1,
          ...(doc.fileMimeType && { fileMimeType: doc.fileMimeType }),
        }),
  });

  const request = (a: Action) => {
    const e = validateRegulationDraft(draft(a));
    if (editing && !file && !doc?.fileName) delete e.fileName;
    if (fileError) e.fileName = fileError;
    setErrors(e as Partial<Record<string, string>>);
    if (Object.values(e).some(Boolean)) {
      toast.error("Lengkapi data wajib sebelum menyimpan.");
      return;
    }
    setConfirm(a);
  };
  const save = () => {
    if (!confirm) return;
    try {
      if (doc) {
        const d = draft(doc.publicationStatus);
        const updated = regulationActions.update(
          doc.id,
          d,
          role,
          file ? { file, changeNote } : undefined,
        );
        toast.success(
          file
            ? `Perubahan disimpan. Versi ${updated.version} perlu diindeks ulang.`
            : "Perubahan metadata disimpan.",
        );
        void backTo();
        return;
      }
      const created = regulationActions.create(draft(confirm), role, file ?? undefined);
      toast.success(
        `Dokumen ${created.id} disimpan sebagai ${publicationLabels[created.publicationStatus]}.`,
      );
      void navigate({ to: "/app/policy" });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menyimpan dokumen.");
    } finally {
      setConfirm(null);
    }
  };

  const goBack = () => {
    if (dirty) setConfirmBack(true);
    else void backTo();
  };

  if (editing ? !perm.edit : !perm.create)
    return (
      <div className="rounded-md border bg-card p-6 text-sm">
        <p className="font-medium">Akses terbatas</p>
        <p className="mt-1 text-muted-foreground">
          {editing
            ? "Peran Anda tidak memiliki izin untuk mengubah dokumen regulasi."
            : "Peran Anda tidak memiliki izin untuk menambah dokumen regulasi."}
        </p>
        <Button asChild variant="outline" className="mt-4">
          <Link to="/app/policy">Kembali ke daftar</Link>
        </Button>
      </div>
    );

  const statusOptions: PublicationStatus[] = perm.publish
    ? ["draft", "needs_review", "published", "archived"]
    : ["draft", "needs_review"];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Button
            variant="ghost"
            onClick={goBack}
            className="mb-2 h-auto justify-start p-0 text-xs text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-3.5 w-3.5" />{" "}
            {editing ? "Detail Dokumen" : "Regulasi & Pedoman"}
          </Button>
          <h1 className="text-2xl font-semibold">{editing ? "Edit Dokumen" : "Tambah Dokumen"}</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {editing
              ? `${doc.id} · Versi ${doc.version}. Mengganti file membuat revisi baru dan menandai dokumen untuk diindeks ulang.`
              : "Unggah dokumen dan lengkapi metadatanya. File hanya disimpan sementara di perangkat ini."}
          </p>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section
          className="min-w-0 space-y-5 rounded-md border bg-card p-5"
          aria-label="Metadata dokumen"
        >
          <Field
            id="reg-file"
            label="Upload Dokumen"
            required
            error={fileError || errors["fileName"]}
          >
            {file ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-md border p-3">
                <FileText className="h-5 w-5 shrink-0 text-primary" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate font-medium">{file.name}</p>
                  <p className="text-muted-foreground">
                    {file.name.split(".").pop()?.toUpperCase()} · {formatSize(file.size)}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => inputRef.current?.click()}
                >
                  Ganti
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  aria-label="Hapus file"
                  onClick={() => {
                    setFile(null);
                    setFileError("");
                    setDirty(true);
                  }}
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>
            ) : editing && doc.fileName ? (
              <div className="mt-1.5 flex items-center gap-3 rounded-md border p-3">
                <FileText className="h-5 w-5 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1 text-xs">
                  <p className="truncate font-medium">{doc.fileName}</p>
                  <p className="text-muted-foreground">
                    File saat ini · Versi {doc.version}
                    {doc.fileSize ? ` · ${formatSize(doc.fileSize)}` : ""}
                  </p>
                </div>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  id="reg-file"
                  onClick={() => inputRef.current?.click()}
                >
                  Ganti File
                </Button>
              </div>
            ) : (
              <Button
                variant="outline"
                type="button"
                id="reg-file"
                onClick={() => inputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragging(true);
                }}
                onDragLeave={() => setDragging(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragging(false);
                  if (e.dataTransfer.files.length !== 1) {
                    setFileError("Pilih satu file utama untuk setiap dokumen.");
                    return;
                  }
                  pick(e.dataTransfer.files[0]);
                }}
                className={`mt-1.5 flex h-auto min-h-36 w-full flex-col items-center gap-2 whitespace-normal rounded-md border border-dashed p-6 text-center text-xs transition-colors ${
                  dragging
                    ? "border-primary bg-accent"
                    : errors["fileName"]
                      ? "border-destructive"
                      : ""
                }`}
              >
                <Upload className="h-5 w-5 text-muted-foreground" />
                <span className="font-medium">Seret file ke sini atau klik untuk memilih</span>
                <span className="text-muted-foreground">
                  PDF, DOCX, atau TXT · maks. {REGULATION_MAX_FILE_BYTES / 1024 / 1024} MB · satu
                  file utama
                </span>
              </Button>
            )}
            <input
              ref={inputRef}
              type="file"
              hidden
              accept=".pdf,.docx,.txt"
              data-testid="reg-file-input"
              onChange={(e) => {
                pick(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </Field>
          {editing && file && (
            <div className="rounded-md border border-dashed p-3 text-xs">
              <p className="font-medium">File akan diganti</p>
              <p className="mt-1 text-muted-foreground">
                Revisi baru (versi {doc.version + 1}) dibuat. Versi lama tetap tercatat dan versi
                terindeks tidak ditimpa; dokumen ditandai Perlu Diindeks Ulang.
              </p>
              <Label htmlFor="reg-change-note" className="mt-3 block">
                Catatan Perubahan
              </Label>
              <Input
                id="reg-change-note"
                className="mt-1.5"
                value={changeNote}
                onChange={(e) => setChangeNote(e.target.value)}
                placeholder="Mis. pembaruan pasal 5"
              />
            </div>
          )}
          <Field id="reg-title" label="Judul Dokumen" required error={errors["title"]}>
            <Input
              id="reg-title"
              className="mt-1.5"
              value={f.title}
              onChange={(e) => set("title", e.target.value)}
            />
          </Field>
          <Field
            id="reg-desc"
            label="Deskripsi Singkat"
            required
            error={errors["description"]}
            hint={`${f.description.trim().length}/500 karakter`}
          >
            <Textarea
              id="reg-desc"
              className="mt-1.5"
              rows={3}
              value={f.description}
              onChange={(e) => set("description", e.target.value)}
            />
          </Field>
          <Field id="reg-category" label="Kategori" required error={errors["categoryId"]}>
            <CategoryCombobox
              id="reg-category"
              invalid={!!errors["categoryId"]}
              value={f.categoryId ? categoryName(f.categoryId) : ""}
              onChange={(name) => set("categoryId", categoryIdByName(name))}
              source={{
                items: categories,
                add: (n, s) => {
                  const r = regulationActions.addCategory(n, s);
                  if (r.ok) set("categoryId", r.category.id);
                  return r;
                },
              }}
            />
          </Field>
          <div className="grid gap-5 sm:grid-cols-2">
            <Field id="reg-number" label="Nomor Dokumen">
              <Input
                id="reg-number"
                className="mt-1.5"
                value={f.documentNumber}
                onChange={(e) => set("documentNumber", e.target.value)}
              />
            </Field>
            <Field id="reg-year" label="Tahun Terbit" error={errors["documentYear"]}>
              <Input
                id="reg-year"
                className="mt-1.5"
                inputMode="numeric"
                value={f.documentYear}
                onChange={(e) => set("documentYear", e.target.value.replace(/\D/g, "").slice(0, 4))}
              />
            </Field>
            <Field id="reg-inst" label="Instansi Penerbit">
              <Input
                id="reg-inst"
                className="mt-1.5"
                value={f.issuingInstitution}
                onChange={(e) => set("issuingInstitution", e.target.value)}
              />
            </Field>
            <Field id="reg-date" label="Tanggal Berlaku">
              <Input
                id="reg-date"
                type="date"
                className="mt-1.5"
                value={f.effectiveDate}
                onChange={(e) => set("effectiveDate", e.target.value)}
              />
            </Field>
          </div>
          <Field id="reg-url" label="Tautan Sumber Resmi" error={errors["sourceUrl"]}>
            <Input
              id="reg-url"
              className="mt-1.5"
              placeholder="https://"
              value={f.sourceUrl}
              onChange={(e) => set("sourceUrl", e.target.value)}
            />
          </Field>
        </section>

        <aside className="min-w-0 space-y-5" aria-label="Pengaturan dokumen">
          <div className="space-y-5 rounded-md border bg-card p-5">
            {editing ? (
              <div className="text-xs">
                <p className="text-sm font-medium">Status Publikasi</p>
                <p className="mt-1">{publicationLabels[doc.publicationStatus]}</p>
                <p className="mt-1 text-muted-foreground">
                  Status diubah melalui aksi peninjauan di halaman detail.
                </p>
              </div>
            ) : (
              <Field
                id="reg-status"
                label="Status Publikasi"
                error={errors["publicationStatus"]}
                required
                hint={
                  perm.publish
                    ? undefined
                    : "Penerbitan memerlukan persetujuan Administrator Utama."
                }
              >
                <select
                  id="reg-status"
                  className={`mt-1.5 ${selectCls}`}
                  value={f.publicationStatus}
                  onChange={(e) => set("publicationStatus", e.target.value)}
                >
                  {statusOptions.map((s) => (
                    <option key={s} value={s}>
                      {publicationLabels[s]}
                    </option>
                  ))}
                </select>
              </Field>
            )}
            <div>
              <Label>
                Tingkat Akses<span className="text-destructive"> *</span>
              </Label>
              <RadioGroup
                className="mt-2 gap-2"
                value={f.accessLevel}
                onValueChange={(v) => set("accessLevel", v)}
              >
                {(Object.keys(accessLabels) as AccessLevel[]).map((a) => (
                  <label
                    key={a}
                    htmlFor={`access-${a}`}
                    className={`flex cursor-pointer gap-2 rounded-md border p-3 text-xs ${f.accessLevel === a ? "border-primary" : ""}`}
                  >
                    <RadioGroupItem id={`access-${a}`} value={a} className="mt-0.5" />
                    <span>
                      <span className="font-medium">{accessLabels[a]}</span>
                      <span className="mt-0.5 block text-muted-foreground">{accessHelp[a]}</span>
                    </span>
                  </label>
                ))}
              </RadioGroup>
            </div>
            {perm.viewInternalNotes && (
              <Field
                id="reg-notes"
                label="Catatan Internal"
                hint="Hanya dapat dilihat oleh administrator yang memiliki hak akses."
              >
                <Textarea
                  id="reg-notes"
                  className="mt-1.5"
                  rows={3}
                  value={f.internalNotes}
                  onChange={(e) => set("internalNotes", e.target.value)}
                />
              </Field>
            )}
          </div>

          <div className="rounded-md border bg-card p-5 text-xs">
            <p className="mb-3 text-sm font-medium">Ringkasan Dokumen</p>
            <dl className="grid gap-2">
              {[
                ["Kategori", f.categoryId ? categoryName(f.categoryId) : "—"],
                ["Status", publicationLabels[f.publicationStatus]],
                ["Akses", accessLabels[f.accessLevel]],
                [
                  "File",
                  file ? `${file.name} (${formatSize(file.size)})` : (doc?.fileName ?? "Belum ada"),
                ],
                [
                  "Nomor / Tahun",
                  [f.documentNumber, f.documentYear].filter(Boolean).join(" / ") || "—",
                ],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-muted-foreground">{k}</dt>
                  <dd className="min-w-0 break-all text-right">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          {editing ? (
            <div className="grid gap-2">
              <Button type="button" onClick={() => request(doc.publicationStatus)}>
                Simpan Perubahan
              </Button>
              <Button type="button" variant="ghost" onClick={goBack}>
                Batal
              </Button>
            </div>
          ) : (
            <div className="grid gap-2">
              {perm.archive && f.publicationStatus === "archived" && (
                <Button onClick={() => request("archived")}>Simpan Arsip</Button>
              )}
              {perm.publish && (
                <Button type="button" onClick={() => request("published")}>
                  Terbitkan
                </Button>
              )}
              <Button
                type="button"
                variant={perm.publish ? "outline" : "default"}
                onClick={() => request("needs_review")}
              >
                Ajukan Peninjauan
              </Button>
              <Button type="button" variant="outline" onClick={() => request("draft")}>
                Simpan Draft
              </Button>
              <Button type="button" variant="ghost" onClick={goBack}>
                Kembali
              </Button>
            </div>
          )}
        </aside>
      </div>

      <AlertDialog open={!!confirm} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          {confirm && (
            <>
              <AlertDialogHeader>
                <AlertDialogTitle>
                  {editing ? "Simpan perubahan?" : actionCopy[confirm].title}
                </AlertDialogTitle>
                <AlertDialogDescription>
                  {editing
                    ? file
                      ? "Metadata diperbarui dan file baru disimpan sebagai revisi baru. Status indeks berubah menjadi Perlu Diindeks Ulang."
                      : "Metadata dokumen diperbarui. Status publikasi tidak berubah."
                    : actionCopy[confirm].body}
                </AlertDialogDescription>
              </AlertDialogHeader>
              <AlertDialogFooter>
                <AlertDialogCancel>Batal</AlertDialogCancel>
                <AlertDialogAction onClick={save}>
                  {editing ? "Simpan" : actionCopy[confirm].cta}
                </AlertDialogAction>
              </AlertDialogFooter>
            </>
          )}
        </AlertDialogContent>
      </AlertDialog>
      <AlertDialog open={confirmBack} onOpenChange={setConfirmBack}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Tinggalkan formulir?</AlertDialogTitle>
            <AlertDialogDescription>
              Isian dan file yang belum disimpan akan dibuang.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Lanjutkan Mengisi</AlertDialogCancel>
            <AlertDialogAction onClick={() => void backTo()}>Tinggalkan</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}
