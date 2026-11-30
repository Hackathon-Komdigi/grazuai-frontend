import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Progress } from "@/components/ui/progress";
import {
  usePolicyJobAction,
  usePolicyJobs,
  type PolicyIngestionJob,
} from "@/lib/policy-metadata-api";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ContentSkeleton, RefreshNotice } from "./loading";

const stages: Record<string, string> = {
  queued: "Antrean",
  converting: "Ekstraksi Docling",
  markdown_ready: "Respons Docling diterima",
  chunking: "Menyimpan segmen teks",
  embedding: "Menyiapkan embedding dokumen",
  indexing: "Pengindeksan",
  completed: "Selesai",
};
const states: Record<string, string> = {
  queued: "Antrean",
  processing: "Diproses",
  completed: "Selesai",
  failed: "Gagal",
  cancelled: "Dibatalkan",
  superseded: "Digantikan",
};
function label(job: PolicyIngestionJob) {
  if (job.status === "completed") return "Indexing selesai, generasi indeks diaktifkan";
  if (job.status === "queued" && Date.parse(job.availableAt) > Date.now())
    return "Menunggu percobaan berikutnya";
  return `${states[job.status] ?? job.status} · ${stages[job.stage] ?? job.stage}`;
}
export function PolicyProcessing({
  documentId,
  versionId,
}: {
  documentId: string;
  versionId: string | null;
}) {
  const jobs = usePolicyJobs(documentId, true);
  const action = usePolicyJobAction(documentId);
  const client = useQueryClient();
  const stateSignature = jobs.data?.items
    .map(
      (job) =>
        `${job.id}:${job.status}:${job.stage}:${job.progressPercent}:${job.extractionComplete}`,
    )
    .join("|");
  useEffect(() => {
    if (!stateSignature) return;
    void Promise.all([
      client.invalidateQueries({ queryKey: ["policy-metadata-detail", documentId] }),
      client.invalidateQueries({ queryKey: ["policy-metadata-versions", documentId] }),
      client.invalidateQueries({ queryKey: ["policy-metadata-documents"] }),
      client.invalidateQueries({ queryKey: ["policy-metadata-summary"] }),
    ]);
  }, [stateSignature, client, documentId]);
  const [reason, setReason] = useState("");
  const [error, setError] = useState("");
  const sending = useRef(false);
  const attempt = useRef<{ signature: string; key: string } | null>(null);
  async function run(jobId?: string) {
    if (sending.current) return;
    sending.current = true;
    setError("");
    try {
      if (jobId) {
        await action.mutateAsync({ action: "cancel", jobId });
        toast.success("Permintaan pembatalan tersimpan.");
      } else if (versionId) {
        const signature = JSON.stringify({ documentId, versionId, reason: reason.trim() });
        if (attempt.current?.signature !== signature)
          attempt.current = { signature, key: crypto.randomUUID() };
        await action.mutateAsync({
          action: "reprocess",
          versionId,
          reason: reason.trim(),
          key: attempt.current.key,
        });
        attempt.current = null;
        setReason("");
        toast.success("Job proses ulang masuk antrean.");
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Permintaan pemrosesan gagal.");
    } finally {
      sending.current = false;
    }
  }
  return (
    <section className="rounded-md border bg-card p-4 sm:p-5">
      <h2 className="text-sm font-medium">Status Pemrosesan</h2>
      <p className="mt-2 text-xs text-muted-foreground">
        Embedding menyiapkan teks untuk indexing. Kesiapan pencarian mengikuti indeks aktif. Proses
        ulang mempertahankan indeks aktif sebelumnya bila tersedia.
      </p>
      {jobs.isPending ? (
        <ContentSkeleton label="Memuat job…" />
      ) : jobs.isError && !jobs.data ? (
        <div role="alert" className="mt-3 text-sm text-destructive">
          {jobs.error.message}
          <Button variant="link" onClick={() => void jobs.refetch()}>
            Coba Lagi
          </Button>
        </div>
      ) : jobs.data?.items.length ? (
        <div className="mt-4 grid max-h-[32rem] gap-3 overflow-y-auto">
          <RefreshNotice fetching={false} error={jobs.error} retry={() => void jobs.refetch()} />
          {jobs.data.items.map((job) => (
            <article key={job.id} className="grid gap-2 rounded-md border p-3 text-xs">
              <p className="font-medium">{label(job)}</p>
              <p className="break-all text-muted-foreground">
                Job {job.id} · versi (ID) {job.versionId}
              </p>
              <Progress value={job.progressPercent} aria-label={`Kemajuan job ${job.id}`} />
              <p>
                {job.progressPercent}% · Percobaan {job.attempt}/{job.maxAttempts}
              </p>
              {job.totalParts > 1 && job.stage === "converting" && (
                <div className="grid gap-1 text-muted-foreground">
                  <p>
                    Ekstraksi Docling · Bagian {job.currentPart || 1} dari {job.totalParts} ·{" "}
                    {job.completedParts} selesai
                  </p>
                  {job.totalParts <= 10 &&
                    Array.from({ length: job.totalParts }, (_, index) => (
                      <p key={index}>
                        Bagian {index + 1}: {index < job.completedParts
                          ? "Selesai"
                          : index + 1 === job.currentPart && job.status === "processing"
                            ? "Diproses"
                            : index + 1 === job.currentPart && job.errorCode
                              ? "Menunggu percobaan"
                              : "Menunggu"}
                      </p>
                    ))}
                </div>
              )}
              {job.extractionComplete && (
                <p>
                  {job.chunkCount} segmen teks · {job.unitCount} unit embedding tersimpan
                </p>
              )}
              {job.errorMessage && (
                <p role="alert" className="text-destructive">
                  {job.errorMessage}
                  {job.errorCode ? ` (${job.errorCode})` : ""}
                </p>
              )}
              {job.totalEmbeddingBatches > 0 && (
                <p>
                  {job.completedEmbeddingUnits}/{job.unitCount} unit selesai ·{" "}
                  {job.completedEmbeddingBatches}/{job.totalEmbeddingBatches} batch embedding
                </p>
              )}
              {job.expectedPoints > 0 && (
                <p>
                  {job.indexedPoints}/{job.expectedPoints} titik tersimpan · {job.verifiedPoints}/
                  {job.expectedPoints} titik terverifikasi
                </p>
              )}
              {job.status === "queued" && Date.parse(job.availableAt) > Date.now() && (
                <p className="text-muted-foreground">
                  Tersedia: {new Date(job.availableAt).toLocaleString("id-ID")}
                </p>
              )}
              {(job.status === "queued" || job.status === "processing") && (
                <Button
                  variant="outline"
                  className="h-11"
                  disabled={action.isPending || job.cancelRequested}
                  onClick={() => void run(job.id)}
                >
                  {job.cancelRequested ? "Pembatalan diminta…" : "Batalkan Job"}
                </Button>
              )}
            </article>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-sm text-muted-foreground">Belum ada job.</p>
      )}
      {error && (
        <p role="alert" className="mt-3 text-sm text-destructive">
          {error}
        </p>
      )}
      {versionId && (
        <form
          className="mt-4 grid gap-3"
          onSubmit={(event) => {
            event.preventDefault();
            void run();
          }}
        >
          <Label htmlFor="policy-reprocess-reason">Alasan Proses Ulang</Label>
          <Textarea
            id="policy-reprocess-reason"
            value={reason}
            maxLength={2000}
            required
            disabled={action.isPending}
            onChange={(event) => setReason(event.target.value)}
          />
          <Button
            type="submit"
            variant="outline"
            className="h-11"
            disabled={
              action.isPending ||
              !reason.trim() ||
              jobs.data?.items.some(
                (job) =>
                  job.versionId === versionId &&
                  (job.status === "queued" || job.status === "processing"),
              )
            }
          >
            {action.isPending ? "Menyimpan…" : "Proses Ulang Versi Saat Ini"}
          </Button>
        </form>
      )}
    </section>
  );
}
