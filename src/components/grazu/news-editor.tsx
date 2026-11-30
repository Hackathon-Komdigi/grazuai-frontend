import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { Eye, ImagePlus, Trash2 } from "lucide-react";
import { RichTextEditor, type RichTextHandle } from "@/components/grazu/rich-text-editor";
import { CategoryCombobox } from "@/components/grazu/category-combobox";
import { toast } from "sonner";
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
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { NewsContent } from "@/components/grazu/news-content";
import { NewsThumbnail } from "@/components/grazu/news-section";
import {
  allowedNewsTransitions,
  formatNewsDate,
  isSlugTaken,
  newsActions,
  newsStatusLabels,
  slugify,
  type NewsArticle,
  type NewsStatus,
} from "@/lib/news";

const MAX = 5 * 1024 * 1024;
const TYPES = ["image/jpeg", "image/png", "image/webp"];
type Errors = Partial<
  Record<
    "title" | "slug" | "category" | "excerpt" | "content" | "thumbnail" | "schedule",
    string | undefined
  >
>;
type Confirm = null | "archive" | "back" | "removeThumb";

export function NewsEditor({ article }: { article?: NewsArticle }) {
  const navigate = useNavigate();
  const [title, setTitle] = useState(article?.title ?? "");
  const [slug, setSlug] = useState(article?.slug ?? "");
  const [slugTouched, setSlugTouched] = useState(!!article);
  const [excerpt, setExcerpt] = useState(article?.excerpt ?? "");
  const [content, setContent] = useState(article?.content ?? "");
  const [category, setCategory] = useState(article?.category ?? "");
  const [status, setStatus] = useState<NewsStatus>(article?.status ?? "draft");
  const [publishedAt, setPublishedAt] = useState(article?.publishedAt?.slice(0, 10) ?? "");
  const [scheduledAt, setScheduledAt] = useState(
    article?.scheduledAt
      ? article.scheduledAt.length === 10
        ? `${article.scheduledAt}T09:00`
        : article.scheduledAt.slice(0, 16)
      : "",
  );
  const [thumb, setThumb] = useState<string | null>(article?.thumbnailUrl ?? null);
  const [author, setAuthor] = useState(article?.authorName ?? "Tim Redaksi GRAZU-AI");
  const [errors, setErrors] = useState<Errors>({});
  const [preview, setPreview] = useState(false);
  const [confirm, setConfirm] = useState<Confirm>(null);
  const [dirty, setDirty] = useState(false);
  const [id, setId] = useState(article?.id);
  const objectUrls = useRef<string[]>([]);
  const fileRef = useRef<HTMLInputElement>(null);
  const rteRef = useRef<RichTextHandle>(null);

  useEffect(() => () => objectUrls.current.forEach((u) => URL.revokeObjectURL(u)), []);
  const touch =
    <T,>(fn: (v: T) => void) =>
    (v: T) => {
      fn(v);
      setDirty(true);
    };

  const onTitle = (v: string) => {
    setTitle(v);
    setDirty(true);
    if (!slugTouched) setSlug(slugify(v));
  };

  function pickFile(f: File | undefined) {
    if (!f) return;
    if (!TYPES.includes(f.type)) {
      toast.error("Format gambar harus JPG, PNG, atau WebP.");
      return;
    }
    if (f.size > MAX) {
      toast.error("Ukuran gambar maksimal 5 MB.");
      return;
    }
    if (thumb?.startsWith("blob:")) {
      URL.revokeObjectURL(thumb);
      objectUrls.current = objectUrls.current.filter((u) => u !== thumb);
    }
    const url = URL.createObjectURL(f);
    objectUrls.current.push(url);
    setThumb(url);
    setDirty(true);
    setErrors((e) => ({ ...e, thumbnail: undefined }));
  }

  function validate(target: NewsStatus, body = content): Errors {
    const e: Errors = {};
    if (!title.trim()) e.title = "Judul berita wajib diisi.";
    if (!slug.trim()) e.slug = "Slug URL wajib diisi.";
    else if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(slug))
      e.slug = "Slug hanya boleh berisi huruf kecil, angka, dan tanda hubung.";
    else if (isSlugTaken(slug, id)) e.slug = "Slug sudah digunakan oleh artikel lain.";
    if (!category) e.category = "Pilih kategori berita.";
    if (!excerpt.trim()) e.excerpt = "Ringkasan berita wajib diisi.";
    if (!body.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<(img|hr|table)\b/i.test(body))
      e.content = "Konten berita wajib diisi.";
    if (target === "published" && !thumb)
      e.thumbnail = "Thumbnail wajib diunggah sebelum berita diterbitkan.";
    if (target === "scheduled") {
      if (!scheduledAt) e.schedule = "Tentukan tanggal dan jam publikasi.";
      else if (new Date(`${scheduledAt}:00+07:00`).getTime() <= Date.now())
        e.schedule = "Jadwal publikasi harus di masa mendatang.";
      if (!thumb) e.thumbnail = "Thumbnail wajib diunggah sebelum berita dijadwalkan.";
    }
    return e;
  }

  function save(target: NewsStatus) {
    const current = article ? status : "draft";
    if (id && !allowedNewsTransitions[current].includes(target)) {
      {
        toast.error(
          `Status ${newsStatusLabels[current]} tidak dapat diubah langsung menjadi ${newsStatusLabels[target]}. Kembalikan ke Draft terlebih dahulu.`,
        );
        return;
      }
    }
    const committed = rteRef.current?.commit() ?? { ok: true as const, html: content };
    if (!committed.ok) {
      setErrors((x) => ({ ...x, content: committed.message }));
      toast.error("Kode HTML belum valid. Perbaiki sebelum menyimpan.");
      return;
    }
    const finalContent = committed.html;
    if (finalContent !== content) setContent(finalContent);
    const e =
      target === "draft" || target === "archived"
        ? (({ thumbnail, schedule, ...r }) => r)(validate(target, finalContent))
        : validate(target, finalContent);
    // Draft still needs title + unique slug; other fields optional for drafts.
    const draftErrors: Errors = target === "draft" ? { title: e.title, slug: e.slug } : e;
    const clean = Object.fromEntries(Object.entries(draftErrors).filter(([, v]) => v)) as Errors;
    setErrors(clean);
    if (Object.keys(clean).length) {
      toast.error("Periksa kembali isian yang belum valid.");
      return;
    }
    const pub =
      target === "published"
        ? publishedAt || new Date().toISOString().slice(0, 10)
        : target === "archived"
          ? publishedAt || null
          : null;
    const rec = newsActions.upsert({
      id,
      title: title.trim(),
      slug,
      excerpt: excerpt.trim(),
      content: finalContent,
      category,
      status: target,
      publishedAt: pub,
      scheduledAt: target === "scheduled" ? `${scheduledAt}:00+07:00` : null,
      thumbnailUrl: thumb,
      authorName: author.trim() || "Tim Redaksi GRAZU-AI",
    });
    setId(rec.id);
    setStatus(target);
    setDirty(false);
    if (pub) setPublishedAt(pub.slice(0, 10));
    const msg: Record<NewsStatus, string> = {
      draft: "Draft berhasil disimpan.",
      published:
        article?.status === "published"
          ? "Perubahan berhasil disimpan."
          : "Berita berhasil diterbitkan.",
      scheduled: `Berita dijadwalkan untuk ${formatNewsDate(scheduledAt.slice(0, 10))}. Status tetap Terjadwal hingga diterbitkan secara manual.`,
      archived: "Berita berhasil diarsipkan.",
    };
    toast.success(msg[target]);
    if (!article) navigate({ to: "/admin/news/$id/edit", params: { id: rec.id }, replace: true });
  }

  const goBack = () => (dirty ? setConfirm("back") : navigate({ to: "/admin/news" }));
  const previewArticle: NewsArticle = {
    id: id ?? "preview",
    slug,
    title: title || "(Tanpa judul)",
    excerpt,
    content,
    thumbnailUrl: thumb,
    category: category || "Tanpa kategori",
    status,
    createdAt: "",
    updatedAt: "",
    publishedAt: publishedAt || new Date().toISOString().slice(0, 10),
    scheduledAt: null,
    authorName: author,
  };
  const Err = ({ k }: { k: keyof Errors }) =>
    errors[k] ? (
      <p className="mt-1 text-xs text-destructive" role="alert">
        {errors[k]}
      </p>
    ) : null;
  const isPublished = status === "published" && !!id;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button type="button" onClick={goBack} className="text-sm text-link hover:underline">
            ← Kembali
          </button>
          <h1 className="mt-1 text-2xl font-semibold">
            {article ? "Edit Berita" : "Tambah Berita"}
          </h1>
          <p className="text-sm text-muted-foreground">
            Status saat ini:{" "}
            <span className="font-medium text-foreground">{newsStatusLabels[status]}</span>
            {dirty && " · Ada perubahan belum disimpan"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            className="border-primary/50 px-6 text-primary hover:bg-primary/10 hover:text-primary"
            onClick={() => setPreview(true)}
          >
            <Eye size={16} />
            Preview
          </Button>
          <Button variant="outline" onClick={() => save("draft")}>
            Simpan Draft
          </Button>
          {!isPublished && status !== "archived" && (
            <Button variant="secondary" onClick={() => save("scheduled")}>
              Jadwalkan
            </Button>
          )}
          {status !== "archived" && (
            <Button onClick={() => save("published")}>
              {isPublished ? "Simpan Perubahan" : "Terbitkan"}
            </Button>
          )}
          {id && (status === "published" || status === "scheduled") && (
            <Button
              variant="ghost"
              className="text-destructive"
              onClick={() => setConfirm("archive")}
            >
              Arsipkan
            </Button>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="space-y-5 rounded-xl border bg-card p-5" aria-label="Konten artikel">
          <div>
            <Label htmlFor="n-title">Judul Berita *</Label>
            <Input
              id="n-title"
              value={title}
              onChange={(e) => onTitle(e.target.value)}
              placeholder="Contoh: Penguatan Tata Kelola AI di Indonesia"
              className="mt-1.5"
            />
            <Err k="title" />
          </div>
          <div>
            <Label htmlFor="n-slug">Slug URL *</Label>
            <div className="mt-1.5 flex items-center gap-2">
              <span className="text-sm text-muted-foreground">/berita/</span>
              <Input
                id="n-slug"
                value={slug}
                onChange={(e) => {
                  setSlug(e.target.value.toLowerCase().replace(/\s+/g, "-"));
                  setSlugTouched(true);
                  setDirty(true);
                }}
              />
            </div>
            {slugTouched && title && (
              <button
                type="button"
                className="mt-1 text-xs text-link hover:underline"
                onClick={() => {
                  setSlug(slugify(title));
                  setSlugTouched(false);
                }}
              >
                Buat ulang dari judul
              </button>
            )}
            <Err k="slug" />
          </div>
          <div>
            <Label htmlFor="n-excerpt">Ringkasan Berita *</Label>
            <Textarea
              id="n-excerpt"
              rows={3}
              value={excerpt}
              onChange={(e) => touch(setExcerpt)(e.target.value)}
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-muted-foreground">{excerpt.length} karakter</p>
            <Err k="excerpt" />
          </div>
          <div>
            <Label htmlFor="n-content">Konten Berita *</Label>
            <div className="mt-1.5">
              <RichTextEditor
                id="n-content"
                ref={rteRef}
                value={content}
                invalid={!!errors.content}
                onChange={(v) => {
                  if (v !== content) setDirty(true);
                  setContent(v);
                }}
              />
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Gunakan tombol {"</>"} untuk beralih antara Editor Visual dan Kode HTML. Kode yang
              tidak aman (misalnya skrip) akan ditolak.
            </p>
            <Err k="content" />
          </div>
        </section>

        <aside
          className="space-y-5 rounded-xl border bg-card p-5"
          aria-label="Pengaturan publikasi"
        >
          <div>
            <Label>Status Publikasi</Label>
            <p className="mt-1.5 text-sm">{newsStatusLabels[status]}</p>
            <p className="text-xs text-muted-foreground">
              Ubah status melalui tombol aksi di atas.
            </p>
          </div>
          <div>
            <Label htmlFor="n-cat">Kategori *</Label>
            <CategoryCombobox
              id="n-cat"
              value={category}
              onChange={touch(setCategory)}
              invalid={!!errors.category}
            />
            <Err k="category" />
          </div>
          <div>
            <Label htmlFor="n-pub">Tanggal Publikasi</Label>
            <Input
              id="n-pub"
              type="date"
              value={publishedAt}
              onChange={(e) => touch(setPublishedAt)(e.target.value)}
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Kosongkan untuk memakai tanggal hari ini saat diterbitkan.
            </p>
          </div>
          <div>
            <Label htmlFor="n-sched">Jadwal Publikasi (WIB)</Label>
            <Input
              id="n-sched"
              type="datetime-local"
              value={scheduledAt}
              onChange={(e) => touch(setScheduledAt)(e.target.value)}
              className="mt-1.5"
            />
            <p className="mt-1 text-xs text-muted-foreground">
              Mode demo: artikel terjadwal tidak terbit otomatis.
            </p>
            <Err k="schedule" />
          </div>
          <div>
            <Label>Thumbnail</Label>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                pickFile(e.target.files?.[0]);
                e.target.value = "";
              }}
            />
            {thumb ? (
              <div className="mt-1.5 space-y-2">
                <img
                  src={thumb}
                  alt="Pratinjau thumbnail"
                  className="aspect-[16/10] w-full rounded-lg object-cover"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => fileRef.current?.click()}
                  >
                    Ganti
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="ghost"
                    className="text-destructive"
                    onClick={() => setConfirm("removeThumb")}
                  >
                    <Trash2 size={14} /> Hapus
                  </Button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="mt-1.5 flex aspect-[16/10] w-full flex-col items-center justify-center gap-2 rounded-lg border border-dashed text-sm text-muted-foreground hover:bg-muted/40"
              >
                <ImagePlus size={20} /> Pilih gambar
              </button>
            )}
            <p className="mt-1 text-xs text-muted-foreground">
              JPG, PNG, atau WebP, maks. 5 MB. Gambar hanya disimpan di browser ini dan dapat hilang
              saat halaman dimuat ulang.
            </p>
            <Err k="thumbnail" />
          </div>
          <div>
            <Label htmlFor="n-author">Penulis</Label>
            <Input
              id="n-author"
              value={author}
              onChange={(e) => touch(setAuthor)(e.target.value)}
              className="mt-1.5"
            />
          </div>
        </aside>
      </div>

      <Dialog open={preview} onOpenChange={setPreview}>
        <DialogContent className="flex h-[100dvh] max-h-[100dvh] w-full max-w-full flex-col gap-0 overflow-hidden p-0 sm:h-auto sm:max-h-[90vh] sm:max-w-4xl sm:rounded-lg">
          <DialogHeader className="border-b px-5 py-3 pr-12 text-left">
            <DialogTitle className="text-sm font-normal text-muted-foreground">
              Preview artikel — menampilkan perubahan yang belum disimpan
            </DialogTitle>
          </DialogHeader>
          <div className="flex-1 overflow-y-auto overflow-x-hidden px-5 py-6 sm:px-10">
            <article className="mx-auto max-w-3xl">
              <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                <span className="font-medium text-primary">{previewArticle.category}</span>
                {status === "scheduled" ? (
                  <>
                    <span aria-hidden>·</span>
                    <span>
                      Dijadwalkan
                      {scheduledAt ? ` ${formatNewsDate(String(scheduledAt).slice(0, 10))}` : ""} —
                      belum tayang
                    </span>
                  </>
                ) : status === "published" && publishedAt ? (
                  <>
                    <span aria-hidden>·</span>
                    <span>{formatNewsDate(publishedAt)}</span>
                  </>
                ) : status === "draft" ? (
                  <>
                    <span aria-hidden>·</span>
                    <span>Draft — belum diterbitkan</span>
                  </>
                ) : null}
                <span aria-hidden>·</span>
                <span>{previewArticle.authorName}</span>
              </div>
              <h1 className="mt-3 break-words text-3xl font-semibold leading-tight">
                {previewArticle.title}
              </h1>
              <NewsThumbnail article={previewArticle} className="mt-6" />
              {excerpt && <p className="mt-6 text-base font-medium leading-7">{excerpt}</p>}
              <NewsContent source={content} className="break-words" />
            </article>
          </div>
          <div className="flex justify-end gap-2 border-t px-5 py-3">
            <Button variant="outline" onClick={() => setPreview(false)}>
              Kembali ke Editor
            </Button>
            <Button onClick={() => setPreview(false)}>Tutup Preview</Button>
          </div>
        </DialogContent>
      </Dialog>

      <AlertDialog open={confirm !== null} onOpenChange={(o) => !o && setConfirm(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              {confirm === "archive"
                ? "Arsipkan berita ini?"
                : confirm === "back"
                  ? "Tinggalkan halaman?"
                  : "Hapus thumbnail?"}
            </AlertDialogTitle>
            <AlertDialogDescription>
              {confirm === "archive"
                ? "Berita tidak lagi tampil di halaman publik. Anda dapat mengembalikannya ke Draft nanti."
                : confirm === "back"
                  ? "Perubahan yang belum disimpan akan hilang."
                  : "Gambar thumbnail akan dilepas dari artikel ini."}
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (confirm === "archive") save("archived");
                else if (confirm === "back") navigate({ to: "/admin/news" });
                else {
                  setThumb(null);
                  setDirty(true);
                }
                setConfirm(null);
              }}
            >
              {confirm === "archive" ? "Arsipkan" : confirm === "back" ? "Tinggalkan" : "Hapus"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      <p className="text-xs text-muted-foreground">
        Perubahan tersimpan di browser ini; gambar yang baru dipilih hanya berlaku selama sesi.{" "}
        <Link to="/admin/news" className="text-link hover:underline">
          Lihat daftar berita
        </Link>
      </p>
    </div>
  );
}
