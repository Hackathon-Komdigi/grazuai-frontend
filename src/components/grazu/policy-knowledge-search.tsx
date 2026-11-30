import { useEffect, useRef, useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { selectCls } from "@/components/grazu/analytics-ui";
import { PolicyFileActions } from "./policy-file-actions";
import { grazuRequest } from "@/lib/grazu-api";
import type { MetadataRow } from "@/lib/policy-metadata-api";

interface KnowledgeResult {
  chunkId: string;
  documentId: string;
  versionId: string;
  title: string;
  versionNumber: number;
  modality: string;
  score: number;
  text: string;
  textFormat: "canonical_full";
  hierarchyPath: string[];
  chapter: string | null;
  article: string | null;
  clause: string | null;
  sourcePages: number[];
  originalFilename: string;
  mimeType: string;
  source: { downloadPath: string; officialSourceUrl: string | null };
}
interface KnowledgeResponse {
  query: string;
  retrievalStatus: "completed" | "degraded";
  retrievalMode: string;
  results: KnowledgeResult[];
  omittedOversizedChunks: number;
  omittedUnavailableChunks: number;
  responseLimited: boolean;
}

export function PolicyKnowledgeSearch({
  scope,
  categories,
  documents,
}: {
  scope: string;
  categories: { id: string; name: string }[];
  documents: MetadataRow[];
}) {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("");
  const [documentId, setDocumentId] = useState("");
  const [response, setResponse] = useState<{ scope: string; data: KnowledgeResponse } | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const request = useRef<AbortController | null>(null);
  const sequence = useRef(0);
  useEffect(() => {
    const clear = () => {
      sequence.current++;
      request.current?.abort();
      setQuery("");
      setCategory("");
      setDocumentId("");
      setResponse(null);
      setError("");
      setLoading(false);
    };
    clear();
    const expired = () => {
      clear();
      setError("Sesi berakhir. Silakan masuk kembali.");
    };
    window.addEventListener("grazu-session-expired", expired);
    return () => {
      sequence.current++;
      request.current?.abort();
      window.removeEventListener("grazu-session-expired", expired);
    };
  }, [scope]);
  const data = response?.scope === scope ? response.data : null;
  async function search(event: FormEvent) {
    event.preventDefault();
    const text = query.trim();
    if (!text || Array.from(text).length > 4000) {
      setError("Masukkan 1–4.000 karakter untuk mencari isi dokumen.");
      return;
    }
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const run = ++sequence.current;
    setLoading(true);
    setError("");
    setResponse(null);
    try {
      const result = await grazuRequest<KnowledgeResponse>("/knowledge/search", {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({
          query: text,
          topK: 5,
          filters: {
            documentIds: documentId ? [documentId] : [],
            categoryIds: category ? [category] : [],
          },
        }),
      });
      if (run === sequence.current && !controller.signal.aborted)
        setResponse({ scope, data: result });
    } catch (cause) {
      if (run === sequence.current && !controller.signal.aborted)
        setError(cause instanceof Error ? cause.message : "Pencarian belum dapat diselesaikan.");
    } finally {
      if (run === sequence.current) setLoading(false);
    }
  }
  return (
    <section
      className="mb-6 rounded-md border bg-card p-4 sm:p-5"
      aria-labelledby="knowledge-search-heading"
    >
      <h2 id="knowledge-search-heading" className="text-base font-medium">
        Cari Isi Dokumen
      </h2>
      <p className="mt-2 text-sm text-muted-foreground">
        Cari teks dengan indeks dense dan sparse. Hanya dokumen terbit dengan indeks aktif yang
        diizinkan untuk akun Anda yang disertakan. Filter tabel di bawah mencari metadata.
      </p>
      <form onSubmit={(event) => void search(event)} className="mt-4 grid gap-3">
        <Label htmlFor="knowledge-query">Kata atau pertanyaan pencarian</Label>
        <Textarea
          id="knowledge-query"
          value={query}
          rows={3}
          maxLength={8000}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Contoh: kewajiban pelindungan data pribadi"
          aria-describedby="knowledge-search-note"
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="grid gap-2">
            <Label htmlFor="knowledge-category">Kategori isi</Label>
            <select
              id="knowledge-category"
              className={`${selectCls} h-11`}
              value={category}
              onChange={(event) => setCategory(event.target.value)}
            >
              <option value="">Semua kategori</option>
              {categories.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="knowledge-document">Dokumen pada halaman daftar ini</Label>
            <select
              id="knowledge-document"
              className={`${selectCls} h-11`}
              value={documentId}
              onChange={(event) => setDocumentId(event.target.value)}
            >
              <option value="">Semua dokumen yang diizinkan</option>
              {documents
                .filter(
                  (item) => item.publication_status === "published" && item.indexed_version_id,
                )
                .map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title}
                  </option>
                ))}
            </select>
          </div>
        </div>
        <p id="knowledge-search-note" className="text-xs text-muted-foreground">
          Pilihan dokumen mengikuti halaman daftar. Tanpa pilihan, pencarian mencakup seluruh indeks
          yang diizinkan. Hasil berupa teks sumber, tanpa jawaban generatif.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!query.trim()}>
            Cari Isi
          </Button>
          {loading && (
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                sequence.current++;
                request.current?.abort();
                setLoading(false);
              }}
            >
              Batalkan Pencarian
            </Button>
          )}
        </div>
      </form>
      {loading && (
        <p role="status" className="mt-4 text-sm">
          Mencari pada indeks dokumen…
        </p>
      )}
      {error && (
        <p role="alert" className="mt-4 text-sm text-destructive">
          {error}
        </p>
      )}
      {data && (
        <div className="mt-5 grid gap-4">
          <p className="text-xs text-muted-foreground">
            Hasil untuk “{data.query}”. Skor menunjukkan urutan hasil fusi, bukan probabilitas atau
            penilaian keabsahan hukum.
          </p>
          {data.retrievalStatus === "degraded" && (
            <p role="status" className="text-sm">
              Kueri sparse tidak menghasilkan token. Hasil ini menggunakan dense saja.
            </p>
          )}
          {data.omittedUnavailableChunks > 0 && (
            <p role="status" className="text-sm">
              Sebagian teks sumber tidak dapat ditampilkan dengan aman. Gunakan dokumen asli dari
              daftar dokumen.
            </p>
          )}
          {(data.omittedOversizedChunks > 0 || data.responseLimited) && (
            <p role="status" className="text-sm">
              Sebagian teks sumber melebihi batas respons dan tidak ditampilkan. Persempit pencarian
              atau buka dokumen asli; teks hasil yang ditampilkan utuh.
            </p>
          )}
          {data.results.length === 0 && (
            <p role="status" className="text-sm">
              Tidak ada hasil yang dapat ditampilkan dari dokumen terbit dengan indeks aktif yang
              diizinkan.
            </p>
          )}
          {data.results.map((item) => (
            <article key={item.chunkId} className="min-w-0 space-y-3 rounded-md border p-4">
              <Link
                to="/app/policy/$id"
                params={{ id: item.documentId }}
                className="font-medium underline"
              >
                {item.title}
              </Link>
              <p className="text-xs text-muted-foreground">
                Versi sumber {item.versionNumber} ·{" "}
                {item.sourcePages.length
                  ? `Halaman ${item.sourcePages.join(", ")}`
                  : "Nomor halaman tidak tersedia"}
                {item.chapter ? ` · Bab ${item.chapter}` : ""}
                {item.article ? ` · Pasal ${item.article}` : ""}
                {item.clause ? ` · Ayat ${item.clause}` : ""} · Skor peringkat{" "}
                {item.score.toFixed(4)}
              </p>
              {item.hierarchyPath.length > 0 && (
                <p className="text-xs">{item.hierarchyPath.join(" / ")}</p>
              )}
              <p className="whitespace-pre-wrap break-words text-sm">{item.text}</p>
              <PolicyFileActions
                documentId={item.documentId}
                admin={false}
                title={item.title}
                file={{
                  versionId: item.versionId,
                  versionNumber: item.versionNumber,
                  originalFilename: item.originalFilename,
                  mimeType: item.mimeType,
                }}
              />
              <p className="text-xs text-muted-foreground">
                Akses sumber diperiksa ulang saat dibuka; sumber dapat tidak tersedia setelah indeks
                atau izin berubah.
              </p>
              {item.source.officialSourceUrl && (
                <a
                  href={item.source.officialSourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex min-h-11 items-center text-sm underline"
                >
                  Sumber resmi (metadata operator, belum diverifikasi independen)
                </a>
              )}
            </article>
          ))}
        </div>
      )}
    </section>
  );
}
