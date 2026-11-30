import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Check, ChevronDown, Circle, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  buildVectorPayload,
  EMBEDDING_DIMENSIONS,
  EMBEDDING_MODEL,
  getFixture,
  indexingActionLabels,
  latestJob,
  stageLabels,
  stageOrder,
  stageStatusClass,
  stageStatusLabels,
  startIndexing,
  useIndexingJobs,
  type IndexingAction,
  type StageStatus,
} from "@/lib/indexing";
import { indexingLabels, type RegulatoryDocument } from "@/lib/regulations";

const fmt = (iso?: string) =>
  iso ? new Date(iso).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" }) : "—";

function StageIcon({ s }: { s: StageStatus }) {
  if (s === "completed") return <Check className="h-3.5 w-3.5 text-primary" />;
  if (s === "failed") return <X className="h-3.5 w-3.5 text-destructive" />;
  if (s === "processing") return <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />;
  return <Circle className="h-3 w-3 text-muted-foreground" />;
}

export function DocumentProcessing({
  doc,
  canProcess,
  isAdmin,
}: {
  doc: RegulatoryDocument;
  canProcess: boolean;
  isAdmin: boolean;
}) {
  const job = latestJob(useIndexingJobs(), doc.id);
  const fixture = getFixture(doc.id);
  const [q, setQ] = useState("");
  const running = job?.status === "queued" || job?.status === "processing";
  const done = job?.status === "completed";
  const stages = job?.stages ?? stageOrder.map((key) => ({ key, status: "not_started" as const }));
  const currentVersion = `${doc.id}-v${doc.version}`;

  const action: IndexingAction | null = !doc.fileName
    ? null
    : !job
      ? "start"
      : job.status === "failed"
        ? "retry"
        : done
          ? "reindex"
          : null;

  const chunks = useMemo(() => {
    if (!done || !fixture) return [];
    const s = q.trim().toLowerCase();
    return fixture.chunks.filter((c) => !s || c.content.toLowerCase().includes(s));
  }, [done, fixture, q]);

  const run = (a: IndexingAction) => {
    try {
      startIndexing(doc.id, a);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Pemrosesan gagal dimulai.");
    }
  };

  const durationSec = fixture?.durationSec;
  const metrics: [string, string][] = [
    ["Jumlah Halaman", done && fixture ? String(fixture.pages) : "—"],
    ["Jumlah Karakter", done && fixture ? fixture.characters.toLocaleString("id-ID") : "—"],
    ["Jumlah Chunk", done && fixture ? String(fixture.chunks.length) : "—"],
    ["Dimensi Embedding", done ? String(EMBEDDING_DIMENSIONS) : "—"],
    ["Model Embedding", EMBEDDING_MODEL],
    ["Status Indeks", indexingLabels[doc.indexingStatus]],
    ["Waktu Pemrosesan", done && durationSec ? `${durationSec} detik` : "—"],
  ];

  return (
    <section className="rounded-md border bg-card p-5" aria-label="Pemrosesan Dokumen">
      <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium">Pemrosesan Dokumen</h2>
          <p className="text-xs text-muted-foreground">
            Simulasi lokal alur ekstraksi, pemecahan teks, embedding, dan indeks vektor. Tidak ada
            model AI atau layanan basis data vektor yang dipanggil.
          </p>
        </div>
        {canProcess && (
          <div className="flex gap-2">
            {action && (
              <Button size="sm" onClick={() => run(action)}>
                {indexingActionLabels[action]}
              </Button>
            )}
            {running && (
              <Button size="sm" disabled>
                <Loader2 className="mr-1 h-4 w-4 animate-spin" /> Memproses…
              </Button>
            )}
          </div>
        )}
      </div>

      {!doc.fileName && (
        <p className="mb-3 text-xs text-muted-foreground">
          Unggah file dokumen untuk memulai pemrosesan.
        </p>
      )}
      {job && job.documentVersionId !== currentVersion && (
        <p className="mb-3 text-xs">
          Hasil terakhir berasal dari {job.documentVersionId}; versi aktif {currentVersion} perlu
          diindeks ulang.
        </p>
      )}

      <ol className="space-y-0">
        {stages.map((s, i) => (
          <li key={s.key} className="relative flex gap-3 pb-4 last:pb-0">
            {i < stages.length - 1 && (
              <span className="absolute left-[11px] top-6 h-[calc(100%-1.25rem)] w-px bg-border" />
            )}
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border bg-background">
              <StageIcon s={s.status} />
            </span>
            <div className="flex min-w-0 flex-1 flex-wrap items-center justify-between gap-2 pt-0.5">
              <span className="text-sm">
                {i + 1}. {stageLabels[s.key]}
              </span>
              <span className={`status ${stageStatusClass(s.status)} text-xs`}>
                {stageStatusLabels[s.status]}
              </span>
            </div>
          </li>
        ))}
      </ol>

      {job?.status === "failed" && (
        <p className="mt-4 rounded-md border border-destructive/30 p-3 text-xs text-destructive">
          {job.errorMessage} Gunakan “Coba Lagi” untuk mengulang pemrosesan.
        </p>
      )}
      {done && (
        <p className="mt-4 rounded-md border p-3 text-xs">
          Hasil simulasi: {job.chunkCount ?? 0} chunk disiapkan untuk koleksi{" "}
          <code>{job.vectorCollection}</code> · {job.documentVersionId} · selesai{" "}
          {fmt(job.completedAt)}.
          {!fixture && " Metrik tidak tersedia untuk file yang diunggah pada sesi ini."}
        </p>
      )}

      <h3 className="mb-2 mt-5 text-xs font-medium uppercase tracking-wide text-muted-foreground">
        Ringkasan Pemrosesan
      </h3>
      <dl className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        {metrics.map(([k, v]) => (
          <div key={k} className="min-w-0">
            <dt className="text-xs text-muted-foreground">{k}</dt>
            <dd className="mt-0.5 break-words">{v}</dd>
          </div>
        ))}
      </dl>

      {done && fixture && (
        <>
          <div className="mb-2 mt-6 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              Pratinjau Chunk
            </h3>
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Cari dalam chunk…"
              aria-label="Cari dalam chunk"
              className="h-8 w-full sm:w-60"
            />
          </div>
          {chunks.length === 0 ? (
            <p className="text-sm text-muted-foreground">Tidak ada chunk yang cocok.</p>
          ) : (
            <ul className="max-h-96 divide-y overflow-auto rounded-md border text-sm">
              {chunks.map((c) => (
                <li key={c.id} className="space-y-1 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-medium">
                      Chunk #{c.index + 1} · Halaman {c.page}
                    </span>
                    <span className="status status-success">Terindeks</span>
                  </div>
                  <p className="text-muted-foreground">{c.content}</p>
                  <p className="text-xs text-muted-foreground">
                    ±{c.tokens} token · {c.id} · {job.documentVersionId}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {isAdmin && (
            <Collapsible className="mt-6 rounded-md border">
              <CollapsibleTrigger className="flex w-full items-center justify-between p-3 text-sm font-medium">
                Metadata Indeks Vektor
                <ChevronDown className="h-4 w-4" />
              </CollapsibleTrigger>
              <CollapsibleContent className="space-y-2 border-t p-3 text-xs">
                <p className="text-muted-foreground">
                  Hanya untuk administrator. Contoh payload untuk chunk pertama; catatan internal
                  tidak pernah disertakan. Filter pencarian (status terbit, versi aktif, tingkat
                  akses, otorisasi pengguna) akan dibangun oleh backend tepercaya — aplikasi tidak
                  mengakses koleksi vektor secara langsung.
                </p>
                <pre className="overflow-auto rounded-md bg-muted p-3">
                  {JSON.stringify(
                    buildVectorPayload(
                      doc,
                      job.documentVersionId,
                      fixture.chunks[0]!,
                      job.completedAt,
                    ),
                    null,
                    2,
                  )}
                </pre>
              </CollapsibleContent>
            </Collapsible>
          )}
        </>
      )}
    </section>
  );
}
